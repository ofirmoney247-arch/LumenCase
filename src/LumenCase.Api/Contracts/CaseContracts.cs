using LumenCase.Api.Domain;

namespace LumenCase.Api.Contracts;

public sealed record DashboardResponse(
    int NeedsReviewCount,
    int InProgressCount,
    int FollowUpRequiredCount,
    int ResolvedThisWeekCount,
    IReadOnlyList<CaseListItemResponse> RecentCases);

public sealed record CaseListItemResponse(
    Guid Id,
    string Reference,
    string Title,
    string AccountName,
    string ContactName,
    CaseStatus Status,
    CasePriority Priority,
    string OwnerName,
    DateTime DueAtUtc,
    int PendingFieldCount,
    int OpenActionCount);

public sealed record CaseDetailResponse(
    Guid Id,
    string Reference,
    string Title,
    string Summary,
    CaseStatus Status,
    CasePriority Priority,
    string OwnerName,
    DateTime DueAtUtc,
    DateTime CreatedAtUtc,
    AccountResponse Account,
    ContactResponse Contact,
    IReadOnlyList<DocumentResponse> Documents,
    IReadOnlyList<FollowUpActionResponse> FollowUpActions,
    IReadOnlyList<AuditEventResponse> AuditEvents);

public sealed record AccountResponse(Guid Id, string Name, string Industry);

public sealed record ContactResponse(Guid Id, string FullName, string Email, string JobTitle);

public sealed record DocumentResponse(
    Guid Id,
    string FileName,
    string DocumentType,
    DateTime ReceivedAtUtc,
    DateTime? ExtractedAtUtc,
    DocumentReviewStatus ReviewStatus,
    IReadOnlyList<ExtractedFieldResponse> Fields);

public sealed record ExtractedFieldResponse(
    Guid Id,
    string Label,
    string Value,
    string? VerifiedValue,
    string DisplayValue,
    double Confidence,
    string SourceLabel,
    bool IsRequired,
    FieldDecision Decision,
    string? ReviewerNote,
    DateTime? DecidedAtUtc);

public sealed record FollowUpActionResponse(
    Guid Id,
    string Title,
    string? Description,
    string AssignedTo,
    DateTime DueAtUtc,
    DateTime CreatedAtUtc,
    ActionStatus Status);

public sealed record AuditEventResponse(
    Guid Id,
    AuditEventType Type,
    string Message,
    string Actor,
    DateTime OccurredAtUtc);

public sealed record UpdateExtractedFieldRequest(
    string? Value,
    FieldDecision Decision,
    string? ReviewerNote);

public sealed record UpdateCaseStatusRequest(CaseStatus Status);

public sealed record CreateFollowUpActionRequest(
    string Title,
    string? Description,
    string AssignedTo,
    DateTime DueAtUtc);

public sealed record UpdateFollowUpActionStatusRequest(ActionStatus Status);
