using LumenCase.Api.Contracts;
using LumenCase.Api.Domain;

namespace LumenCase.Api.Services;

public static class CaseMappings
{
    public static CaseListItemResponse ToListItem(CaseRecord reviewCase) => new(
        reviewCase.Id,
        reviewCase.Reference,
        reviewCase.Title,
        reviewCase.Account.Name,
        reviewCase.Contact.FullName,
        reviewCase.Status,
        reviewCase.Priority,
        reviewCase.OwnerName,
        reviewCase.DueAtUtc,
        reviewCase.Documents.SelectMany(document => document.Fields).Count(field => field.Decision == FieldDecision.Pending),
        reviewCase.FollowUpActions.Count(action => action.Status == ActionStatus.Open));

    public static CaseDetailResponse ToDetail(CaseRecord reviewCase) => new(
        reviewCase.Id,
        reviewCase.Reference,
        reviewCase.Title,
        reviewCase.Summary,
        reviewCase.Status,
        reviewCase.Priority,
        reviewCase.OwnerName,
        reviewCase.DueAtUtc,
        reviewCase.CreatedAtUtc,
        new AccountResponse(reviewCase.Account.Id, reviewCase.Account.Name, reviewCase.Account.Industry),
        new ContactResponse(reviewCase.Contact.Id, reviewCase.Contact.FullName, reviewCase.Contact.Email, reviewCase.Contact.JobTitle),
        reviewCase.Documents
            .OrderBy(document => document.ReceivedAtUtc)
            .Select(ToDocument)
            .ToList(),
        reviewCase.FollowUpActions
            .OrderBy(action => action.Status)
            .ThenBy(action => action.DueAtUtc)
            .Select(ToAction)
            .ToList(),
        reviewCase.AuditEvents
            .OrderByDescending(auditEvent => auditEvent.OccurredAtUtc)
            .Select(ToAuditEvent)
            .ToList());

    public static DocumentResponse ToDocument(ReviewDocument document) => new(
        document.Id,
        document.FileName,
        document.DocumentType,
        document.ReceivedAtUtc,
        document.ExtractedAtUtc,
        document.ReviewStatus,
        document.Fields
            .OrderBy(field => field.Label)
            .Select(field => new ExtractedFieldResponse(
                field.Id,
                field.Label,
                field.Value,
                field.VerifiedValue,
                field.VerifiedValue ?? field.Value,
                field.Confidence,
                field.SourceLabel,
                field.IsRequired,
                field.Decision,
                field.ReviewerNote,
                field.DecidedAtUtc))
            .ToList());

    public static FollowUpActionResponse ToAction(FollowUpAction action) => new(
        action.Id,
        action.Title,
        action.Description,
        action.AssignedTo,
        action.DueAtUtc,
        action.CreatedAtUtc,
        action.Status);

    public static AuditEventResponse ToAuditEvent(AuditEvent auditEvent) => new(
        auditEvent.Id,
        auditEvent.Type,
        auditEvent.Message,
        auditEvent.Actor,
        auditEvent.OccurredAtUtc);
}
