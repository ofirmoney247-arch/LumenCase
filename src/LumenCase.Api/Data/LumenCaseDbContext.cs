using LumenCase.Api.Domain;
using Microsoft.EntityFrameworkCore;

namespace LumenCase.Api.Data;

public sealed class LumenCaseDbContext(DbContextOptions<LumenCaseDbContext> options) : DbContext(options)
{
    public DbSet<Account> Accounts => Set<Account>();
    public DbSet<Contact> Contacts => Set<Contact>();
    public DbSet<CaseRecord> Cases => Set<CaseRecord>();
    public DbSet<ReviewDocument> Documents => Set<ReviewDocument>();
    public DbSet<ExtractedField> ExtractedFields => Set<ExtractedField>();
    public DbSet<FollowUpAction> FollowUpActions => Set<FollowUpAction>();
    public DbSet<AuditEvent> AuditEvents => Set<AuditEvent>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<Account>(entity =>
        {
            entity.Property(x => x.Name).HasMaxLength(160).IsRequired();
            entity.Property(x => x.Industry).HasMaxLength(120).IsRequired();
        });

        modelBuilder.Entity<Contact>(entity =>
        {
            entity.Ignore(x => x.FullName);
            entity.Property(x => x.FirstName).HasMaxLength(80).IsRequired();
            entity.Property(x => x.LastName).HasMaxLength(80).IsRequired();
            entity.Property(x => x.Email).HasMaxLength(160).IsRequired();
            entity.Property(x => x.JobTitle).HasMaxLength(120).IsRequired();
            entity.HasOne(x => x.Account)
                .WithMany(x => x.Contacts)
                .HasForeignKey(x => x.AccountId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<CaseRecord>(entity =>
        {
            entity.HasIndex(x => x.Reference).IsUnique();
            entity.Property(x => x.Reference).HasMaxLength(32).IsRequired();
            entity.Property(x => x.Title).HasMaxLength(180).IsRequired();
            entity.Property(x => x.Summary).HasMaxLength(1200).IsRequired();
            entity.Property(x => x.OwnerName).HasMaxLength(120).IsRequired();
            entity.Property(x => x.Status).HasConversion<string>().HasMaxLength(32);
            entity.Property(x => x.Priority).HasConversion<string>().HasMaxLength(32);
            entity.HasOne(x => x.Account)
                .WithMany(x => x.Cases)
                .HasForeignKey(x => x.AccountId)
                .OnDelete(DeleteBehavior.Restrict);
            entity.HasOne(x => x.Contact)
                .WithMany()
                .HasForeignKey(x => x.ContactId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<ReviewDocument>(entity =>
        {
            entity.Property(x => x.FileName).HasMaxLength(260).IsRequired();
            entity.Property(x => x.DocumentType).HasMaxLength(100).IsRequired();
            entity.Property(x => x.ReviewStatus).HasConversion<string>().HasMaxLength(32);
            entity.HasOne(x => x.Case)
                .WithMany(x => x.Documents)
                .HasForeignKey(x => x.CaseId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<ExtractedField>(entity =>
        {
            entity.Property(x => x.Label).HasMaxLength(120).IsRequired();
            entity.Property(x => x.Value).HasMaxLength(500).IsRequired();
            entity.Property(x => x.VerifiedValue).HasMaxLength(500);
            entity.Property(x => x.SourceLabel).HasMaxLength(120).IsRequired();
            entity.Property(x => x.Decision).HasConversion<string>().HasMaxLength(32);
            entity.Property(x => x.ReviewerNote).HasMaxLength(500);
            entity.HasOne(x => x.ReviewDocument)
                .WithMany(x => x.Fields)
                .HasForeignKey(x => x.ReviewDocumentId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<FollowUpAction>(entity =>
        {
            entity.Property(x => x.Title).HasMaxLength(180).IsRequired();
            entity.Property(x => x.Description).HasMaxLength(800);
            entity.Property(x => x.AssignedTo).HasMaxLength(120).IsRequired();
            entity.Property(x => x.Status).HasConversion<string>().HasMaxLength(32);
            entity.HasOne(x => x.Case)
                .WithMany(x => x.FollowUpActions)
                .HasForeignKey(x => x.CaseId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<AuditEvent>(entity =>
        {
            entity.Property(x => x.Type).HasConversion<string>().HasMaxLength(48);
            entity.Property(x => x.Message).HasMaxLength(500).IsRequired();
            entity.Property(x => x.Actor).HasMaxLength(120).IsRequired();
            entity.HasOne(x => x.Case)
                .WithMany(x => x.AuditEvents)
                .HasForeignKey(x => x.CaseId)
                .OnDelete(DeleteBehavior.Cascade);
        });
    }
}
