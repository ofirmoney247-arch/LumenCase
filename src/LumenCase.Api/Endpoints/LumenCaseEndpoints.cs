using LumenCase.Api.Contracts;
using LumenCase.Api.Data;
using LumenCase.Api.Domain;
using LumenCase.Api.Services;
using Microsoft.EntityFrameworkCore;

namespace LumenCase.Api.Endpoints;

public static class LumenCaseEndpoints
{
    public static IEndpointRouteBuilder MapLumenCaseEndpoints(this IEndpointRouteBuilder app)
    {
        var api = app.MapGroup("/api");

        api.MapGet("/dashboard", GetDashboardAsync);
        api.MapGet("/cases", GetCasesAsync);
        api.MapGet("/cases/{caseId:guid}", GetCaseAsync);
        api.MapPatch("/cases/{caseId:guid}/documents/{documentId:guid}/fields/{fieldId:guid}", UpdateFieldAsync);
        api.MapPatch("/cases/{caseId:guid}/status", UpdateStatusAsync);
        api.MapPost("/cases/{caseId:guid}/actions", CreateFollowUpActionAsync);
        api.MapPatch("/cases/{caseId:guid}/actions/{actionId:guid}/status", UpdateFollowUpActionStatusAsync);
        api.MapPost("/documents/{documentId:guid}/extract", RunSyntheticExtractionAsync);
        api.MapPost("/demo/practice-case", ResetPracticeCaseAsync);

        return app;
    }

    private static async Task<IResult> GetDashboardAsync(LumenCaseDbContext db, CancellationToken cancellationToken)
    {
        var startOfWeek = DateTime.UtcNow.Date.AddDays(-7);
        var recentCases = await WithListData(db.Cases)
            .OrderByDescending(reviewCase => reviewCase.UpdatedAtUtc)
            .Take(5)
            .ToListAsync(cancellationToken);

        var response = new DashboardResponse(
            await db.Cases.CountAsync(reviewCase => reviewCase.Status == CaseStatus.NeedsReview, cancellationToken),
            await db.Cases.CountAsync(reviewCase => reviewCase.Status == CaseStatus.InProgress, cancellationToken),
            await db.Cases.CountAsync(reviewCase => reviewCase.Status == CaseStatus.FollowUpRequired, cancellationToken),
            await db.Cases.CountAsync(
                reviewCase => reviewCase.Status == CaseStatus.Resolved && reviewCase.UpdatedAtUtc >= startOfWeek,
                cancellationToken),
            recentCases.Select(CaseMappings.ToListItem).ToList());

        return Results.Ok(response);
    }

    private static async Task<IResult> GetCasesAsync(
        LumenCaseDbContext db,
        string? query,
        CaseStatus? status,
        CasePriority? priority,
        CancellationToken cancellationToken)
    {
        var cases = WithListData(db.Cases);
        if (!string.IsNullOrWhiteSpace(query))
        {
            var pattern = $"%{query.Trim()}%";
            cases = cases.Where(reviewCase =>
                EF.Functions.Like(reviewCase.Reference, pattern) ||
                EF.Functions.Like(reviewCase.Title, pattern) ||
                EF.Functions.Like(reviewCase.Account.Name, pattern) ||
                EF.Functions.Like(reviewCase.Contact.FirstName, pattern) ||
                EF.Functions.Like(reviewCase.Contact.LastName, pattern));
        }

        if (status is not null)
        {
            cases = cases.Where(reviewCase => reviewCase.Status == status);
        }

        if (priority is not null)
        {
            cases = cases.Where(reviewCase => reviewCase.Priority == priority);
        }

        var result = await cases
            .OrderBy(reviewCase => reviewCase.Priority == CasePriority.High ? 0 : reviewCase.Priority == CasePriority.Normal ? 1 : 2)
            .ThenBy(reviewCase => reviewCase.DueAtUtc)
            .ToListAsync(cancellationToken);

        return Results.Ok(result.Select(CaseMappings.ToListItem));
    }

    private static async Task<IResult> GetCaseAsync(
        Guid caseId,
        ICaseWorkflowService workflow,
        CancellationToken cancellationToken)
    {
        var reviewCase = await workflow.GetCaseAsync(caseId, cancellationToken);
        return reviewCase is null ? Results.NotFound() : Results.Ok(reviewCase);
    }

    private static async Task<IResult> UpdateFieldAsync(
        Guid caseId,
        Guid documentId,
        Guid fieldId,
        UpdateExtractedFieldRequest request,
        ICaseWorkflowService workflow,
        CancellationToken cancellationToken)
    {
        try
        {
            var reviewCase = await workflow.UpdateFieldAsync(caseId, documentId, fieldId, request, cancellationToken);
            return reviewCase is null ? Results.NotFound() : Results.Ok(reviewCase);
        }
        catch (DomainRuleException exception)
        {
            return ValidationError(exception.Message);
        }
    }

    private static async Task<IResult> UpdateStatusAsync(
        Guid caseId,
        UpdateCaseStatusRequest request,
        ICaseWorkflowService workflow,
        CancellationToken cancellationToken)
    {
        if (!Enum.IsDefined(request.Status))
        {
            return ValidationError("Choose a valid case status.");
        }

        try
        {
            var reviewCase = await workflow.UpdateStatusAsync(caseId, request, cancellationToken);
            return reviewCase is null ? Results.NotFound() : Results.Ok(reviewCase);
        }
        catch (DomainRuleException exception)
        {
            return ValidationError(exception.Message);
        }
    }

    private static async Task<IResult> CreateFollowUpActionAsync(
        Guid caseId,
        CreateFollowUpActionRequest request,
        ICaseWorkflowService workflow,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(request.Title) || request.Title.Trim().Length > 180)
        {
            return ValidationError("Action title is required and must be 180 characters or fewer.");
        }

        if (string.IsNullOrWhiteSpace(request.AssignedTo) || request.AssignedTo.Trim().Length > 120)
        {
            return ValidationError("An action assignee is required and must be 120 characters or fewer.");
        }

        if (request.DueAtUtc == default)
        {
            return ValidationError("A due date is required.");
        }

        try
        {
            var reviewCase = await workflow.CreateFollowUpActionAsync(caseId, request, cancellationToken);
            return reviewCase is null ? Results.NotFound() : Results.Created($"/api/cases/{caseId}", reviewCase);
        }
        catch (DomainRuleException exception)
        {
            return ValidationError(exception.Message);
        }
    }

    private static async Task<IResult> UpdateFollowUpActionStatusAsync(
        Guid caseId,
        Guid actionId,
        UpdateFollowUpActionStatusRequest request,
        ICaseWorkflowService workflow,
        CancellationToken cancellationToken)
    {
        if (!Enum.IsDefined(request.Status))
        {
            return ValidationError("Choose a valid action status.");
        }

        var reviewCase = await workflow.UpdateFollowUpActionStatusAsync(caseId, actionId, request, cancellationToken);
        return reviewCase is null ? Results.NotFound() : Results.Ok(reviewCase);
    }

    private static async Task<IResult> RunSyntheticExtractionAsync(
        Guid documentId,
        LumenCaseDbContext db,
        IExtractionService extractionService,
        CancellationToken cancellationToken)
    {
        var document = await db.Documents
            .Include(candidate => candidate.Fields)
            .Include(candidate => candidate.Case)
                .ThenInclude(reviewCase => reviewCase.AuditEvents)
            .SingleOrDefaultAsync(candidate => candidate.Id == documentId, cancellationToken);
        if (document is null)
        {
            return Results.NotFound();
        }

        var extractedValues = await extractionService.ExtractAsync(document, cancellationToken);
        document.Fields.Clear();
        foreach (var value in extractedValues)
        {
            var field = new ExtractedField
            {
                ReviewDocument = document,
                ReviewDocumentId = document.Id,
                Label = value.Label,
                Value = value.Value,
                Confidence = value.Confidence,
                SourceLabel = value.SourceLabel,
                IsRequired = value.IsRequired,
                Decision = FieldDecision.Pending
            };
            document.Fields.Add(field);
            db.ExtractedFields.Add(field);
        }

        document.ExtractedAtUtc = DateTime.UtcNow;
        document.ReviewStatus = DocumentReviewStatus.NeedsReview;
        document.Case.Status = CaseStatus.NeedsReview;
        document.Case.UpdatedAtUtc = DateTime.UtcNow;
        var auditEvent = new AuditEvent
        {
            Case = document.Case,
            CaseId = document.CaseId,
            Type = AuditEventType.ExtractionCompleted,
            Message = $"Mock extraction produced {extractedValues.Count} candidate values for {document.FileName}.",
            Actor = "LumenCase extractor",
            OccurredAtUtc = DateTime.UtcNow
        };
        document.Case.AuditEvents.Add(auditEvent);
        db.AuditEvents.Add(auditEvent);

        await db.SaveChangesAsync(cancellationToken);
        return Results.Ok(CaseMappings.ToDocument(document));
    }

    private static async Task<IResult> ResetPracticeCaseAsync(
        IPracticeScenarioService practiceScenario,
        CancellationToken cancellationToken) =>
        Results.Ok(await practiceScenario.ResetAsync(cancellationToken));

    private static IQueryable<CaseRecord> WithListData(IQueryable<CaseRecord> cases) =>
        cases
            .AsSplitQuery()
            .Include(reviewCase => reviewCase.Account)
            .Include(reviewCase => reviewCase.Contact)
            .Include(reviewCase => reviewCase.Documents)
                .ThenInclude(document => document.Fields)
            .Include(reviewCase => reviewCase.FollowUpActions);

    private static IResult ValidationError(string message) => Results.ValidationProblem(
        new Dictionary<string, string[]>
        {
            ["workflow"] = [message]
        });
}
