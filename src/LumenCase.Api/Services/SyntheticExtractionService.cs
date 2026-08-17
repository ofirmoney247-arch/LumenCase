using LumenCase.Api.Domain;

namespace LumenCase.Api.Services;

public sealed record ExtractedValue(
    string Label,
    string Value,
    double Confidence,
    string SourceLabel,
    bool IsRequired);

public interface IExtractionService
{
    Task<IReadOnlyList<ExtractedValue>> ExtractAsync(ReviewDocument document, CancellationToken cancellationToken);
}

/// <summary>
/// Deterministic local substitute for a future OCR provider. It deliberately does not read real files.
/// </summary>
public sealed class SyntheticExtractionService : IExtractionService
{
    public Task<IReadOnlyList<ExtractedValue>> ExtractAsync(ReviewDocument document, CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();

        IReadOnlyList<ExtractedValue> values = document.DocumentType switch
        {
            "Supplier invoice" =>
            [
                new("Invoice number", "INV-00001", 0.99, "Invoice No.", true),
                new("Invoice date", "2026-08-01", 0.96, "Date", true),
                new("Total amount", "₪ 1,250.00", 0.78, "Grand total", true)
            ],
            "Delivery confirmation" =>
            [
                new("Reference number", "DC-00001", 0.97, "Ref.", true),
                new("Delivery address", "14 HaNevi'im St., Haifa", 0.71, "Ship to", true),
                new("Delivery date", "2026-08-01", 0.94, "Delivered", true)
            ],
            _ =>
            [
                new("Reference number", "REF-00001", 0.91, "Reference", true),
                new("Document date", "2026-08-01", 0.88, "Date", true)
            ]
        };

        return Task.FromResult(values);
    }
}
