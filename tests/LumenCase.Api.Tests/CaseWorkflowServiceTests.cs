using LumenCase.Api.Contracts;
using LumenCase.Api.Data;
using LumenCase.Api.Domain;
using LumenCase.Api.Services;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace LumenCase.Api.Tests;

public sealed class CaseWorkflowServiceTests
{
    [Fact]
    public async Task Reviewing_every_pending_field_moves_a_case_to_in_progress_and_records_audit_history()
    {
        await using var db = await CreateSeededContextAsync();
        var reviewCase = await db.Cases
            .AsNoTracking()
            .Include(candidate => candidate.Documents)
                .ThenInclude(document => document.Fields)
            .SingleAsync(candidate => candidate.Reference == "LC-24017");
        var workflow = new CaseWorkflowService(db);

        CaseDetailResponse? result = null;
        foreach (var field in reviewCase.Documents.SelectMany(document => document.Fields)
                     .Where(field => field.Decision == FieldDecision.Pending))
        {
            result = await workflow.UpdateFieldAsync(
                reviewCase.Id,
                field.ReviewDocumentId,
                field.Id,
                new UpdateExtractedFieldRequest(field.Value, FieldDecision.Verified, "Verified in test."),
                CancellationToken.None);
        }

        var completedCase = Assert.IsType<CaseDetailResponse>(result);
        Assert.Equal(CaseStatus.InProgress, completedCase.Status);
        Assert.All(completedCase.Documents.SelectMany(document => document.Fields), field =>
            Assert.NotEqual(FieldDecision.Pending, field.Decision));
        Assert.Contains(completedCase.AuditEvents, auditEvent =>
            auditEvent.Type == AuditEventType.CaseStatusChanged &&
            auditEvent.Message.Contains("All extracted fields were decided", StringComparison.Ordinal));
    }

    [Fact]
    public async Task Resolving_a_case_with_a_pending_required_field_is_rejected()
    {
        await using var db = await CreateSeededContextAsync();
        var reviewCase = await db.Cases.SingleAsync(candidate => candidate.Reference == "LC-24017");
        var workflow = new CaseWorkflowService(db);

        var exception = await Assert.ThrowsAsync<DomainRuleException>(() => workflow.UpdateStatusAsync(
            reviewCase.Id,
            new UpdateCaseStatusRequest(CaseStatus.Resolved),
            CancellationToken.None));

        Assert.Equal("Required extracted fields must be reviewed before resolving a case.", exception.Message);
    }

    [Fact]
    public async Task Completing_the_last_follow_up_action_returns_the_case_to_in_progress()
    {
        await using var db = await CreateSeededContextAsync();
        var reviewCase = await db.Cases.SingleAsync(candidate => candidate.Reference == "LC-24018");
        var workflow = new CaseWorkflowService(db);

        var result = await workflow.CreateFollowUpActionAsync(
            reviewCase.Id,
            new CreateFollowUpActionRequest(
                "Confirm warehouse handoff",
                "Synthetic test action.",
                "Maya Cohen",
                DateTime.UtcNow.AddDays(1)),
            CancellationToken.None);

        var changedCase = Assert.IsType<CaseDetailResponse>(result);
        Assert.Equal(CaseStatus.FollowUpRequired, changedCase.Status);
        var action = Assert.Single(changedCase.FollowUpActions);
        Assert.Equal("Confirm warehouse handoff", action.Title);
        Assert.Equal(ActionStatus.Open, action.Status);

        var completedCase = await workflow.UpdateFollowUpActionStatusAsync(
            reviewCase.Id,
            action.Id,
            new UpdateFollowUpActionStatusRequest(ActionStatus.Complete),
            CancellationToken.None);

        var resolvedAction = Assert.IsType<CaseDetailResponse>(completedCase);
        Assert.Equal(CaseStatus.InProgress, resolvedAction.Status);
        Assert.Equal(ActionStatus.Complete, Assert.Single(resolvedAction.FollowUpActions).Status);
    }

    private static async Task<LumenCaseDbContext> CreateSeededContextAsync()
    {
        var options = new DbContextOptionsBuilder<LumenCaseDbContext>()
            .UseSqlite("Data Source=:memory:")
            .Options;
        var db = new LumenCaseDbContext(options);
        await db.Database.OpenConnectionAsync();
        await db.Database.EnsureCreatedAsync();
        await LumenCaseSeedData.InitializeAsync(db);
        db.ChangeTracker.Clear();
        return db;
    }
}
