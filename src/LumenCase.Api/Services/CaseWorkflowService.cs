using LumenCase.Api.Contracts;
using LumenCase.Api.Data;
using LumenCase.Api.Domain;
using Microsoft.EntityFrameworkCore;

namespace LumenCase.Api.Services;

public sealed class DomainRuleException(string message) : Exception(message);

public interface ICaseWorkflowService
{
    Task<CaseDetailResponse?> GetCaseAsync(Guid caseId, CancellationToken cancellationToken);
    Task<CaseDetailResponse?> UpdateFieldAsync(
        Guid caseId,
        Guid documentId,
        Guid fieldId,
        UpdateExtractedFieldRequest request,
        CancellationToken cancellationToken);
    Task<CaseDetailResponse?> UpdateStatusAsync(
        Guid caseId,
        UpdateCaseStatusRequest request,
        CancellationToken cancellationToken);
    Task<CaseDetailResponse?> CreateFollowUpActionAsync(
        Guid caseId,
        CreateFollowUpActionRequest request,
        CancellationToken cancellationToken);
    Task<CaseDetailResponse?> UpdateFollowUpActionStatusAsync(
        Guid caseId,
        Guid actionId,
        UpdateFollowUpActionStatusRequest request,
        CancellationToken cancellationToken);
}

public sealed class CaseWorkflowService(LumenCaseDbContext db) : ICaseWorkflowService
{
    public async Task<CaseDetailResponse?> GetCaseAsync(Guid caseId, CancellationToken cancellationToken)
    {
        var reviewCase = await FindCaseAsync(caseId, cancellationToken);
        return reviewCase is null ? null : CaseMappings.ToDetail(reviewCase);
    }

    public async Task<CaseDetailResponse?> UpdateFieldAsync(
        Guid caseId,
        Guid documentId,
        Guid fieldId,
        UpdateExtractedFieldRequest request,
        CancellationToken cancellationToken)
    {
        if (request.Decision is not (FieldDecision.Verified or FieldDecision.Corrected))
        {
            throw new DomainRuleException("Choose either Verified or Corrected when reviewing a field.");
        }

        if (request.Decision == FieldDecision.Corrected && string.IsNullOrWhiteSpace(request.Value))
        {
            throw new DomainRuleException("A corrected field must include the reviewed value.");
        }

        var reviewCase = await FindCaseAsync(caseId, cancellationToken);
        if (reviewCase is null)
        {
            return null;
        }

        var document = reviewCase.Documents.SingleOrDefault(candidate => candidate.Id == documentId);
        var field = document?.Fields.SingleOrDefault(candidate => candidate.Id == fieldId);
        if (field is null)
        {
            return null;
        }

        var reviewedValue = string.IsNullOrWhiteSpace(request.Value) ? field.Value : request.Value.Trim();
        field.VerifiedValue = reviewedValue;
        field.Decision = request.Decision;
        field.ReviewerNote = string.IsNullOrWhiteSpace(request.ReviewerNote) ? null : request.ReviewerNote.Trim();
        field.DecidedAtUtc = DateTime.UtcNow;
        reviewCase.UpdatedAtUtc = DateTime.UtcNow;

        AddAudit(
            reviewCase,
            request.Decision == FieldDecision.Corrected ? AuditEventType.FieldCorrected : AuditEventType.FieldVerified,
            request.Decision == FieldDecision.Corrected
                ? $"{field.Label} was corrected during review."
                : $"{field.Label} was verified during review.",
            "Current reviewer");

        if (document is not null && document.Fields.All(candidate => candidate.Decision != FieldDecision.Pending))
        {
            document.ReviewStatus = DocumentReviewStatus.Verified;
        }

        if (reviewCase.Status == CaseStatus.NeedsReview && AllFieldsReviewed(reviewCase))
        {
            reviewCase.Status = CaseStatus.InProgress;
            AddAudit(reviewCase, AuditEventType.CaseStatusChanged, "All extracted fields were decided; case moved to In progress.", "System");
        }

        await db.SaveChangesAsync(cancellationToken);
        return CaseMappings.ToDetail(reviewCase);
    }

    public async Task<CaseDetailResponse?> UpdateStatusAsync(
        Guid caseId,
        UpdateCaseStatusRequest request,
        CancellationToken cancellationToken)
    {
        var reviewCase = await FindCaseAsync(caseId, cancellationToken);
        if (reviewCase is null)
        {
            return null;
        }

        if (reviewCase.Status == request.Status)
        {
            return CaseMappings.ToDetail(reviewCase);
        }

        if (request.Status == CaseStatus.Resolved)
        {
            if (reviewCase.Documents.SelectMany(document => document.Fields)
                .Any(field => field.IsRequired && field.Decision == FieldDecision.Pending))
            {
                throw new DomainRuleException("Required extracted fields must be reviewed before resolving a case.");
            }

            if (reviewCase.FollowUpActions.Any(action => action.Status == ActionStatus.Open))
            {
                throw new DomainRuleException("Complete or remove open follow-up actions before resolving a case.");
            }
        }

        var previousStatus = reviewCase.Status;
        reviewCase.Status = request.Status;
        reviewCase.UpdatedAtUtc = DateTime.UtcNow;
        AddAudit(
            reviewCase,
            AuditEventType.CaseStatusChanged,
            $"Case status changed from {ToDisplay(previousStatus)} to {ToDisplay(request.Status)}.",
            "Current reviewer");

        await db.SaveChangesAsync(cancellationToken);
        return CaseMappings.ToDetail(reviewCase);
    }

    public async Task<CaseDetailResponse?> CreateFollowUpActionAsync(
        Guid caseId,
        CreateFollowUpActionRequest request,
        CancellationToken cancellationToken)
    {
        var reviewCase = await FindCaseAsync(caseId, cancellationToken);
        if (reviewCase is null)
        {
            return null;
        }

        if (reviewCase.Status == CaseStatus.Resolved)
        {
            throw new DomainRuleException("Reopen a resolved case before adding a follow-up action.");
        }

        var action = new FollowUpAction
        {
            Case = reviewCase,
            CaseId = reviewCase.Id,
            Title = request.Title.Trim(),
            Description = string.IsNullOrWhiteSpace(request.Description) ? null : request.Description.Trim(),
            AssignedTo = request.AssignedTo.Trim(),
            DueAtUtc = request.DueAtUtc.ToUniversalTime(),
            CreatedAtUtc = DateTime.UtcNow,
            Status = ActionStatus.Open
        };
        reviewCase.FollowUpActions.Add(action);
        db.FollowUpActions.Add(action);
        reviewCase.UpdatedAtUtc = DateTime.UtcNow;
        AddAudit(reviewCase, AuditEventType.ActionCreated, $"Follow-up action created: {action.Title}.", "Current reviewer");

        if (reviewCase.Status != CaseStatus.FollowUpRequired)
        {
            var previousStatus = reviewCase.Status;
            reviewCase.Status = CaseStatus.FollowUpRequired;
            AddAudit(
                reviewCase,
                AuditEventType.CaseStatusChanged,
                $"Case status changed from {ToDisplay(previousStatus)} to Follow-up required.",
                "System");
        }

        await db.SaveChangesAsync(cancellationToken);
        return CaseMappings.ToDetail(reviewCase);
    }

    public async Task<CaseDetailResponse?> UpdateFollowUpActionStatusAsync(
        Guid caseId,
        Guid actionId,
        UpdateFollowUpActionStatusRequest request,
        CancellationToken cancellationToken)
    {
        var reviewCase = await FindCaseAsync(caseId, cancellationToken);
        if (reviewCase is null)
        {
            return null;
        }

        var action = reviewCase.FollowUpActions.SingleOrDefault(candidate => candidate.Id == actionId);
        if (action is null)
        {
            return null;
        }

        if (action.Status == request.Status)
        {
            return CaseMappings.ToDetail(reviewCase);
        }

        action.Status = request.Status;
        reviewCase.UpdatedAtUtc = DateTime.UtcNow;
        AddAudit(
            reviewCase,
            request.Status == ActionStatus.Complete ? AuditEventType.ActionCompleted : AuditEventType.ActionReopened,
            request.Status == ActionStatus.Complete
                ? $"Follow-up action completed: {action.Title}."
                : $"Follow-up action reopened: {action.Title}.",
            "Current reviewer");

        if (request.Status == ActionStatus.Open && reviewCase.Status != CaseStatus.FollowUpRequired)
        {
            var previousStatus = reviewCase.Status;
            reviewCase.Status = CaseStatus.FollowUpRequired;
            AddAudit(
                reviewCase,
                AuditEventType.CaseStatusChanged,
                $"Case status changed from {ToDisplay(previousStatus)} to Follow-up required.",
                "System");
        }

        if (request.Status == ActionStatus.Complete &&
            reviewCase.Status == CaseStatus.FollowUpRequired &&
            reviewCase.FollowUpActions.All(candidate => candidate.Status == ActionStatus.Complete))
        {
            reviewCase.Status = CaseStatus.InProgress;
            AddAudit(reviewCase, AuditEventType.CaseStatusChanged, "All follow-up actions are complete; case moved to In progress.", "System");
        }

        await db.SaveChangesAsync(cancellationToken);
        return CaseMappings.ToDetail(reviewCase);
    }

    private async Task<CaseRecord?> FindCaseAsync(Guid caseId, CancellationToken cancellationToken) =>
        await db.Cases
            .AsSplitQuery()
            .Include(reviewCase => reviewCase.Account)
            .Include(reviewCase => reviewCase.Contact)
            .Include(reviewCase => reviewCase.Documents)
                .ThenInclude(document => document.Fields)
            .Include(reviewCase => reviewCase.FollowUpActions)
            .Include(reviewCase => reviewCase.AuditEvents)
            .SingleOrDefaultAsync(reviewCase => reviewCase.Id == caseId, cancellationToken);

    private static bool AllFieldsReviewed(CaseRecord reviewCase) =>
        reviewCase.Documents.SelectMany(document => document.Fields).All(field => field.Decision != FieldDecision.Pending);

    private void AddAudit(CaseRecord reviewCase, AuditEventType type, string message, string actor)
    {
        var auditEvent = new AuditEvent
        {
            Case = reviewCase,
            CaseId = reviewCase.Id,
            Type = type,
            Message = message,
            Actor = actor,
            OccurredAtUtc = DateTime.UtcNow
        };
        reviewCase.AuditEvents.Add(auditEvent);
        db.AuditEvents.Add(auditEvent);
    }

    private static string ToDisplay(CaseStatus status) => status switch
    {
        CaseStatus.NeedsReview => "Needs review",
        CaseStatus.InProgress => "In progress",
        CaseStatus.FollowUpRequired => "Follow-up required",
        CaseStatus.Resolved => "Resolved",
        _ => status.ToString()
    };
}
