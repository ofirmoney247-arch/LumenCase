namespace LumenCase.Api.Domain;

public sealed class Account
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string Name { get; set; } = string.Empty;
    public string Industry { get; set; } = string.Empty;
    public ICollection<Contact> Contacts { get; set; } = new List<Contact>();
    public ICollection<CaseRecord> Cases { get; set; } = new List<CaseRecord>();
}

public sealed class Contact
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid AccountId { get; set; }
    public Account Account { get; set; } = null!;
    public string FirstName { get; set; } = string.Empty;
    public string LastName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string JobTitle { get; set; } = string.Empty;

    public string FullName => $"{FirstName} {LastName}";
}

public sealed class CaseRecord
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string Reference { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Summary { get; set; } = string.Empty;
    public Guid AccountId { get; set; }
    public Account Account { get; set; } = null!;
    public Guid ContactId { get; set; }
    public Contact Contact { get; set; } = null!;
    public CaseStatus Status { get; set; }
    public CasePriority Priority { get; set; }
    public string OwnerName { get; set; } = string.Empty;
    public DateTime DueAtUtc { get; set; }
    public DateTime CreatedAtUtc { get; set; }
    public DateTime UpdatedAtUtc { get; set; }
    public ICollection<ReviewDocument> Documents { get; set; } = new List<ReviewDocument>();
    public ICollection<FollowUpAction> FollowUpActions { get; set; } = new List<FollowUpAction>();
    public ICollection<AuditEvent> AuditEvents { get; set; } = new List<AuditEvent>();
}

public sealed class ReviewDocument
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid CaseId { get; set; }
    public CaseRecord Case { get; set; } = null!;
    public string FileName { get; set; } = string.Empty;
    public string DocumentType { get; set; } = string.Empty;
    public DateTime ReceivedAtUtc { get; set; }
    public DateTime? ExtractedAtUtc { get; set; }
    public DocumentReviewStatus ReviewStatus { get; set; }
    public ICollection<ExtractedField> Fields { get; set; } = new List<ExtractedField>();
}

public sealed class ExtractedField
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid ReviewDocumentId { get; set; }
    public ReviewDocument ReviewDocument { get; set; } = null!;
    public string Label { get; set; } = string.Empty;
    public string Value { get; set; } = string.Empty;
    public string? VerifiedValue { get; set; }
    public double Confidence { get; set; }
    public string SourceLabel { get; set; } = string.Empty;
    public bool IsRequired { get; set; }
    public FieldDecision Decision { get; set; }
    public string? ReviewerNote { get; set; }
    public DateTime? DecidedAtUtc { get; set; }
}

public sealed class FollowUpAction
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid CaseId { get; set; }
    public CaseRecord Case { get; set; } = null!;
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string AssignedTo { get; set; } = string.Empty;
    public DateTime DueAtUtc { get; set; }
    public DateTime CreatedAtUtc { get; set; }
    public ActionStatus Status { get; set; }
}

public sealed class AuditEvent
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid CaseId { get; set; }
    public CaseRecord Case { get; set; } = null!;
    public AuditEventType Type { get; set; }
    public string Message { get; set; } = string.Empty;
    public string Actor { get; set; } = string.Empty;
    public DateTime OccurredAtUtc { get; set; }
}
