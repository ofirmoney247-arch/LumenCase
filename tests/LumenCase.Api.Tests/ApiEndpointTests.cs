using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using LumenCase.Api.Contracts;
using LumenCase.Api.Domain;
using Xunit;

namespace LumenCase.Api.Tests;

public sealed class ApiEndpointTests(LumenCaseApiFactory factory) : IClassFixture<LumenCaseApiFactory>
{
    private static readonly JsonSerializerOptions SerializerOptions = new(JsonSerializerDefaults.Web)
    {
        Converters = { new JsonStringEnumConverter() }
    };

    private readonly HttpClient client = factory.CreateClient();

    [Fact]
    public async Task Dashboard_returns_seeded_queue_metrics_and_recent_cases()
    {
        var response = await client.GetAsync("/api/dashboard");

        response.EnsureSuccessStatusCode();
        var dashboard = Assert.IsType<DashboardResponse>(
            await response.Content.ReadFromJsonAsync<DashboardResponse>(SerializerOptions));
        Assert.Equal(1, dashboard.NeedsReviewCount);
        Assert.Equal(1, dashboard.InProgressCount);
        Assert.Equal(1, dashboard.FollowUpRequiredCount);
        Assert.Equal(1, dashboard.ResolvedThisWeekCount);
        Assert.Contains(dashboard.RecentCases, reviewCase => reviewCase.Reference == "LC-24017");
    }

    [Fact]
    public async Task Field_review_endpoint_persists_a_decision_and_appends_an_audit_event()
    {
        var reviewCase = await GetCaseAsync("LC-24017");
        var pending = reviewCase.Documents
            .SelectMany(document => document.Fields.Select(field => new { DocumentId = document.Id, Field = field }))
            .First(candidate => candidate.Field.Decision == FieldDecision.Pending);

        var response = await client.PatchAsJsonAsync(
            $"/api/cases/{reviewCase.Id}/documents/{pending.DocumentId}/fields/{pending.Field.Id}",
            new
            {
                value = pending.Field.DisplayValue,
                decision = "Verified",
                reviewerNote = "Verified by the integration test."
            });

        response.EnsureSuccessStatusCode();
        var updated = Assert.IsType<CaseDetailResponse>(
            await response.Content.ReadFromJsonAsync<CaseDetailResponse>(SerializerOptions));
        var updatedField = updated.Documents.SelectMany(document => document.Fields)
            .Single(field => field.Id == pending.Field.Id);
        Assert.Equal(FieldDecision.Verified, updatedField.Decision);
        Assert.Contains(updated.AuditEvents, auditEvent =>
            auditEvent.Type == AuditEventType.FieldVerified &&
            auditEvent.Message.Contains(pending.Field.Label, StringComparison.Ordinal));
    }

    [Fact]
    public async Task Resolving_a_case_with_pending_required_fields_returns_problem_details()
    {
        var reviewCase = await GetCaseAsync("LC-24017");

        var response = await client.PatchAsJsonAsync(
            $"/api/cases/{reviewCase.Id}/status",
            new { status = "Resolved" });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var problem = await response.Content.ReadFromJsonAsync<JsonElement>();
        var message = problem.GetProperty("errors").GetProperty("workflow")[0].GetString();
        Assert.Contains("Required extracted fields must be reviewed", message, StringComparison.Ordinal);
    }

    private async Task<CaseDetailResponse> GetCaseAsync(string reference)
    {
        var cases = await client.GetFromJsonAsync<List<CaseListItemResponse>>("/api/cases", SerializerOptions)
            ?? throw new InvalidOperationException("The cases endpoint returned no payload.");
        var reviewCase = cases.Single(candidate => candidate.Reference == reference);
        return await client.GetFromJsonAsync<CaseDetailResponse>($"/api/cases/{reviewCase.Id}", SerializerOptions)
            ?? throw new InvalidOperationException($"Case {reference} returned no payload.");
    }
}
