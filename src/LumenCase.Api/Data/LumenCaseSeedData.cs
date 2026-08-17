using LumenCase.Api.Domain;
using Microsoft.EntityFrameworkCore;

namespace LumenCase.Api.Data;

public static class LumenCaseSeedData
{
    public static async Task InitializeAsync(LumenCaseDbContext db, CancellationToken cancellationToken = default)
    {
        if (await db.Cases.AnyAsync(cancellationToken))
        {
            return;
        }

        var today = DateTime.UtcNow.Date;

        var aster = new Account
        {
            Id = Guid.Parse("e25d4e43-a5bd-4050-ac24-901226940001"),
            Name = "Aster & Finch Logistics",
            Industry = "Freight and logistics"
        };
        var solara = new Account
        {
            Id = Guid.Parse("e25d4e43-a5bd-4050-ac24-901226940002"),
            Name = "Solara Office Supply",
            Industry = "Business supplies"
        };
        var cedar = new Account
        {
            Id = Guid.Parse("e25d4e43-a5bd-4050-ac24-901226940003"),
            Name = "Cedar & Coast Services",
            Industry = "Professional services"
        };

        var adina = Contact(aster, "Adina", "Levy", "adina.levy@example.test", "Accounts payable lead");
        var samir = Contact(solara, "Samir", "Haddad", "samir.haddad@example.test", "Operations manager");
        var noa = Contact(cedar, "Noa", "Ben-Ari", "noa.benari@example.test", "Finance coordinator");
        aster.Contacts.Add(adina);
        solara.Contacts.Add(samir);
        cedar.Contacts.Add(noa);

        var invoiceReview = CreateCase(
            "LC-24017",
            "Verify supplier invoice details",
            "A supplier invoice needs confirmation before the payment run can proceed.",
            aster,
            adina,
            CaseStatus.NeedsReview,
            CasePriority.High,
            "Maya Cohen",
            today.AddDays(1),
            today.AddDays(-1));
        var invoice = Document(invoiceReview, "invoice-lc-24017.pdf", "Supplier invoice", today.AddDays(-1), DocumentReviewStatus.NeedsReview);
        invoice.Fields.Add(Field(invoice, "Invoice number", "INV-42817", 0.99, "Invoice No.", true, FieldDecision.Pending));
        invoice.Fields.Add(Field(invoice, "Invoice date", "2026-08-13", 0.96, "Date", true, FieldDecision.Pending));
        invoice.Fields.Add(Field(invoice, "Total amount", "₪ 12,480.00", 0.74, "Grand total", true, FieldDecision.Pending));
        invoice.Fields.Add(Field(invoice, "Payment terms", "Net 30", 0.88, "Terms", false, FieldDecision.Verified, "Net 30", "Confirmed against supplier terms."));
        invoiceReview.Documents.Add(invoice);
        AddAudit(invoiceReview, AuditEventType.CaseCreated, "Case created from a synthetic incoming invoice.", "System", today.AddDays(-1).AddHours(8));
        AddAudit(invoiceReview, AuditEventType.ExtractionCompleted, "Mock extraction produced four candidate values.", "LumenCase extractor", today.AddDays(-1).AddHours(8).AddMinutes(1));

        var addressReview = CreateCase(
            "LC-24018",
            "Confirm delivery address correction",
            "The delivery address was corrected by a reviewer and is awaiting a final operational check.",
            solara,
            samir,
            CaseStatus.InProgress,
            CasePriority.Normal,
            "Maya Cohen",
            today.AddDays(2),
            today.AddDays(-2));
        var delivery = Document(addressReview, "delivery-confirmation-lc-24018.pdf", "Delivery confirmation", today.AddDays(-2), DocumentReviewStatus.Verified);
        delivery.Fields.Add(Field(delivery, "Reference number", "DC-90314", 0.98, "Ref.", true, FieldDecision.Verified, "DC-90314"));
        delivery.Fields.Add(Field(delivery, "Delivery address", "14 Hanevi'im St., Haifa", 0.61, "Ship to", true, FieldDecision.Corrected, "14 HaNevi'im Street, Haifa", "Normalized street formatting after manual review."));
        delivery.Fields.Add(Field(delivery, "Delivery date", "2026-08-16", 0.93, "Delivered", true, FieldDecision.Verified, "2026-08-16"));
        addressReview.Documents.Add(delivery);
        AddAudit(addressReview, AuditEventType.CaseCreated, "Case created from a synthetic delivery confirmation.", "System", today.AddDays(-2).AddHours(9));
        AddAudit(addressReview, AuditEventType.FieldCorrected, "Delivery address corrected by Maya Cohen.", "Maya Cohen", today.AddDays(-1).AddHours(11));

        var followUp = CreateCase(
            "LC-24019",
            "Request missing purchase order",
            "All extracted values were confirmed; the account needs to provide the matching purchase order.",
            cedar,
            noa,
            CaseStatus.FollowUpRequired,
            CasePriority.High,
            "Avi Rosen",
            today.AddDays(3),
            today.AddDays(-3));
        var receipt = Document(followUp, "receipt-lc-24019.pdf", "Payment receipt", today.AddDays(-3), DocumentReviewStatus.Verified);
        receipt.Fields.Add(Field(receipt, "Receipt number", "RC-7712", 0.97, "Receipt #", true, FieldDecision.Verified, "RC-7712"));
        receipt.Fields.Add(Field(receipt, "Amount received", "₪ 6,210.50", 0.98, "Total paid", true, FieldDecision.Verified, "₪ 6,210.50"));
        receipt.Fields.Add(Field(receipt, "Payment date", "2026-08-14", 0.95, "Date paid", true, FieldDecision.Verified, "2026-08-14"));
        followUp.Documents.Add(receipt);
        followUp.FollowUpActions.Add(new FollowUpAction
        {
            Title = "Request the matching purchase order",
            Description = "Ask Noa for the PO reference before reconciling the payment.",
            AssignedTo = "Avi Rosen",
            DueAtUtc = today.AddDays(1).AddHours(14),
            CreatedAtUtc = today.AddDays(-1).AddHours(13),
            Status = ActionStatus.Open
        });
        AddAudit(followUp, AuditEventType.ActionCreated, "Follow-up action assigned to Avi Rosen.", "Maya Cohen", today.AddDays(-1).AddHours(13));

        var resolved = CreateCase(
            "LC-24020",
            "Archive verified service report",
            "Review completed and no follow-up is required.",
            aster,
            adina,
            CaseStatus.Resolved,
            CasePriority.Low,
            "Avi Rosen",
            today.AddDays(-1),
            today.AddDays(-5));
        var report = Document(resolved, "service-report-lc-24020.pdf", "Service report", today.AddDays(-5), DocumentReviewStatus.Verified);
        report.Fields.Add(Field(report, "Service ticket", "SR-10082", 0.99, "Ticket", true, FieldDecision.Verified, "SR-10082"));
        report.Fields.Add(Field(report, "Completion date", "2026-08-12", 0.96, "Completed", true, FieldDecision.Verified, "2026-08-12"));
        resolved.Documents.Add(report);
        AddAudit(resolved, AuditEventType.CaseStatusChanged, "Case marked resolved after verification.", "Avi Rosen", today.AddDays(-1).AddHours(16));

        aster.Cases.Add(invoiceReview);
        aster.Cases.Add(resolved);
        solara.Cases.Add(addressReview);
        cedar.Cases.Add(followUp);

        db.Accounts.AddRange(aster, solara, cedar);
        await db.SaveChangesAsync(cancellationToken);
    }

    private static Contact Contact(Account account, string firstName, string lastName, string email, string jobTitle) => new()
    {
        Account = account,
        AccountId = account.Id,
        FirstName = firstName,
        LastName = lastName,
        Email = email,
        JobTitle = jobTitle
    };

    private static CaseRecord CreateCase(
        string reference,
        string title,
        string summary,
        Account account,
        Contact contact,
        CaseStatus status,
        CasePriority priority,
        string owner,
        DateTime dueAtUtc,
        DateTime createdAtUtc) => new()
        {
            Reference = reference,
            Title = title,
            Summary = summary,
            Account = account,
            AccountId = account.Id,
            Contact = contact,
            ContactId = contact.Id,
            Status = status,
            Priority = priority,
            OwnerName = owner,
            DueAtUtc = dueAtUtc,
            CreatedAtUtc = createdAtUtc,
            UpdatedAtUtc = createdAtUtc
        };

    private static ReviewDocument Document(
        CaseRecord reviewCase,
        string fileName,
        string documentType,
        DateTime receivedAtUtc,
        DocumentReviewStatus reviewStatus) => new()
        {
            Case = reviewCase,
            CaseId = reviewCase.Id,
            FileName = fileName,
            DocumentType = documentType,
            ReceivedAtUtc = receivedAtUtc,
            ExtractedAtUtc = receivedAtUtc.AddMinutes(1),
            ReviewStatus = reviewStatus
        };

    private static ExtractedField Field(
        ReviewDocument document,
        string label,
        string value,
        double confidence,
        string sourceLabel,
        bool isRequired,
        FieldDecision decision,
        string? verifiedValue = null,
        string? reviewerNote = null) => new()
        {
            ReviewDocument = document,
            ReviewDocumentId = document.Id,
            Label = label,
            Value = value,
            VerifiedValue = verifiedValue,
            Confidence = confidence,
            SourceLabel = sourceLabel,
            IsRequired = isRequired,
            Decision = decision,
            ReviewerNote = reviewerNote,
            DecidedAtUtc = decision is FieldDecision.Pending ? null : document.ReceivedAtUtc.AddHours(1)
        };

    private static void AddAudit(CaseRecord reviewCase, AuditEventType type, string message, string actor, DateTime occurredAtUtc)
    {
        reviewCase.AuditEvents.Add(new AuditEvent
        {
            Case = reviewCase,
            CaseId = reviewCase.Id,
            Type = type,
            Message = message,
            Actor = actor,
            OccurredAtUtc = occurredAtUtc
        });
    }
}
