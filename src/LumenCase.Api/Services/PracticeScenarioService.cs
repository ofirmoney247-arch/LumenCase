using System.Globalization;
using LumenCase.Api.Contracts;
using LumenCase.Api.Data;
using LumenCase.Api.Domain;
using Microsoft.EntityFrameworkCore;

namespace LumenCase.Api.Services;

public interface IPracticeScenarioService
{
    Task<CaseDetailResponse> ResetAsync(CancellationToken cancellationToken);
}

public sealed class PracticeScenarioService(LumenCaseDbContext db) : IPracticeScenarioService
{
    public const string PracticeReference = "LC-GUIDE";

    private static readonly Guid AccountId = Guid.Parse("e25d4e43-a5bd-4050-ac24-901226940004");
    private static readonly Guid ContactId = Guid.Parse("f35d4e43-a5bd-4050-ac24-901226940004");
    private static readonly Guid CaseId = Guid.Parse("c45d4e43-a5bd-4050-ac24-901226940005");
    private static readonly Guid DocumentId = Guid.Parse("d55d4e43-a5bd-4050-ac24-901226940005");

    public async Task<CaseDetailResponse> ResetAsync(CancellationToken cancellationToken)
    {
        var existingCase = await db.Cases
            .SingleOrDefaultAsync(reviewCase => reviewCase.Reference == PracticeReference, cancellationToken);
        if (existingCase is not null)
        {
            db.Cases.Remove(existingCase);
            await db.SaveChangesAsync(cancellationToken);
            db.ChangeTracker.Clear();
        }

        var account = await db.Accounts
            .Include(candidate => candidate.Contacts)
            .SingleOrDefaultAsync(candidate => candidate.Id == AccountId, cancellationToken);
        if (account is null)
        {
            account = new Account
            {
                Id = AccountId,
                Name = "Bluebird Event Studio",
                Industry = "Events and hospitality"
            };
            db.Accounts.Add(account);
        }

        var contact = account.Contacts.SingleOrDefault(candidate => candidate.Id == ContactId);
        if (contact is null)
        {
            contact = new Contact
            {
                Id = ContactId,
                Account = account,
                AccountId = account.Id,
                FirstName = "Talia",
                LastName = "Stern",
                Email = "talia.stern@example.test",
                JobTitle = "Finance manager"
            };
            account.Contacts.Add(contact);
        }

        var today = DateTime.UtcNow.Date;
        var reviewCase = new CaseRecord
        {
            Id = CaseId,
            Reference = PracticeReference,
            Title = "Review a fictional equipment invoice",
            Summary = "Bluebird Event Studio needs a human reviewer to confirm an extracted invoice before its synthetic payment run.",
            Account = account,
            AccountId = account.Id,
            Contact = contact,
            ContactId = contact.Id,
            Status = CaseStatus.NeedsReview,
            Priority = CasePriority.High,
            OwnerName = "Maya Cohen",
            DueAtUtc = today.AddDays(2),
            CreatedAtUtc = today.AddHours(9),
            UpdatedAtUtc = today.AddHours(9)
        };
        var document = new ReviewDocument
        {
            Id = DocumentId,
            Case = reviewCase,
            CaseId = reviewCase.Id,
            FileName = "bluebird-equipment-invoice.pdf",
            DocumentType = "Equipment invoice",
            ReceivedAtUtc = today.AddHours(8).AddMinutes(55),
            ExtractedAtUtc = today.AddHours(9),
            ReviewStatus = DocumentReviewStatus.NeedsReview
        };

        document.Fields.Add(CreateField(
            "a65d4e43-a5bd-4050-ac24-901226940051",
            document,
            "Invoice number",
            "BES-1042",
            0.99,
            "Invoice #",
            true));
        document.Fields.Add(CreateField(
            "a65d4e43-a5bd-4050-ac24-901226940052",
            document,
            "Invoice date",
            today.AddDays(-2).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
            0.96,
            "Invoice date",
            true));
        document.Fields.Add(CreateField(
            "a65d4e43-a5bd-4050-ac24-901226940053",
            document,
            "Total amount",
            "₪ 4,860.00",
            0.64,
            "Amount due",
            true));
        document.Fields.Add(CreateField(
            "a65d4e43-a5bd-4050-ac24-901226940054",
            document,
            "Payment terms",
            "Net 30",
            0.91,
            "Terms",
            false,
            FieldDecision.Verified,
            "Net 30",
            today.AddHours(9).AddMinutes(2)));
        reviewCase.Documents.Add(document);

        reviewCase.AuditEvents.Add(new AuditEvent
        {
            Id = Guid.Parse("b75d4e43-a5bd-4050-ac24-901226940061"),
            Case = reviewCase,
            CaseId = reviewCase.Id,
            Type = AuditEventType.CaseCreated,
            Message = "Guided practice case created from a fictional incoming invoice.",
            Actor = "LumenCase guide",
            OccurredAtUtc = today.AddHours(9)
        });
        reviewCase.AuditEvents.Add(new AuditEvent
        {
            Id = Guid.Parse("b75d4e43-a5bd-4050-ac24-901226940062"),
            Case = reviewCase,
            CaseId = reviewCase.Id,
            Type = AuditEventType.ExtractionCompleted,
            Message = "Mock extraction prepared four safe practice values.",
            Actor = "LumenCase extractor",
            OccurredAtUtc = today.AddHours(9).AddMinutes(1)
        });

        db.Cases.Add(reviewCase);
        await db.SaveChangesAsync(cancellationToken);
        return CaseMappings.ToDetail(reviewCase);
    }

    private static ExtractedField CreateField(
        string id,
        ReviewDocument document,
        string label,
        string value,
        double confidence,
        string sourceLabel,
        bool isRequired,
        FieldDecision decision = FieldDecision.Pending,
        string? verifiedValue = null,
        DateTime? decidedAtUtc = null) => new()
        {
            Id = Guid.Parse(id),
            ReviewDocument = document,
            ReviewDocumentId = document.Id,
            Label = label,
            Value = value,
            VerifiedValue = verifiedValue,
            Confidence = confidence,
            SourceLabel = sourceLabel,
            IsRequired = isRequired,
            Decision = decision,
            DecidedAtUtc = decidedAtUtc
        };
}
