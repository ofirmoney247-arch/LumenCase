namespace LumenCase.Api.Domain;

public enum CaseStatus
{
    NeedsReview,
    InProgress,
    FollowUpRequired,
    Resolved
}

public enum CasePriority
{
    Low,
    Normal,
    High
}

public enum DocumentReviewStatus
{
    ExtractionReady,
    NeedsReview,
    Verified
}

public enum FieldDecision
{
    Pending,
    Verified,
    Corrected
}

public enum ActionStatus
{
    Open,
    Complete
}

public enum AuditEventType
{
    CaseCreated,
    ExtractionCompleted,
    FieldVerified,
    FieldCorrected,
    CaseStatusChanged,
    ActionCreated,
    ActionCompleted,
    ActionReopened
}
