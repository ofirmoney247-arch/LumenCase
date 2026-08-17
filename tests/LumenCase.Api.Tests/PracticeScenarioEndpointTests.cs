using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using LumenCase.Api.Contracts;
using LumenCase.Api.Domain;
using Xunit;

namespace LumenCase.Api.Tests;

public sealed class PracticeScenarioEndpointTests(LumenCaseApiFactory factory) : IClassFixture<LumenCaseApiFactory>
{
    private static readonly JsonSerializerOptions SerializerOptions = new(JsonSerializerDefaults.Web)
    {
        Converters = { new JsonStringEnumConverter() }
    };

    private readonly HttpClient client = factory.CreateClient();

    [Fact]
    public async Task Practice_case_can_be_changed_and_reset_to_a_repeatable_starting_state()
    {
        var first = await ResetPracticeCaseAsync();
        Assert.Equal("LC-GUIDE", first.Reference);
        Assert.Equal(CaseStatus.NeedsReview, first.Status);
        Assert.Equal(3, first.Documents.SelectMany(document => document.Fields)
            .Count(field => field.Decision == FieldDecision.Pending));
        Assert.Empty(first.FollowUpActions);

        var invoiceNumber = first.Documents.SelectMany(document => document.Fields)
            .Single(field => field.Label == "Invoice number");
        var document = first.Documents.Single(candidate => candidate.Fields.Any(field => field.Id == invoiceNumber.Id));
        var updateResponse = await client.PatchAsJsonAsync(
            $"/api/cases/{first.Id}/documents/{document.Id}/fields/{invoiceNumber.Id}",
            new { value = invoiceNumber.DisplayValue, decision = "Verified", reviewerNote = "Practice mutation." });
        updateResponse.EnsureSuccessStatusCode();

        var reset = await ResetPracticeCaseAsync();
        Assert.Equal(first.Id, reset.Id);
        Assert.Equal(CaseStatus.NeedsReview, reset.Status);
        Assert.Equal(3, reset.Documents.SelectMany(candidate => candidate.Fields)
            .Count(field => field.Decision == FieldDecision.Pending));
        Assert.All(reset.Documents.SelectMany(candidate => candidate.Fields)
            .Where(field => field.IsRequired), field => Assert.Equal(FieldDecision.Pending, field.Decision));
        Assert.Empty(reset.FollowUpActions);
        Assert.Equal(2, reset.AuditEvents.Count);
    }

    private async Task<CaseDetailResponse> ResetPracticeCaseAsync()
    {
        var response = await client.PostAsync("/api/demo/practice-case", content: null);
        response.EnsureSuccessStatusCode();
        return Assert.IsType<CaseDetailResponse>(
            await response.Content.ReadFromJsonAsync<CaseDetailResponse>(SerializerOptions));
    }
}
