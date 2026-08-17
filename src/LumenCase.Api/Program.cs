using System.Text.Json.Serialization;
using LumenCase.Api.Data;
using LumenCase.Api.Endpoints;
using LumenCase.Api.Services;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddProblemDetails();
builder.Services.ConfigureHttpJsonOptions(options =>
{
    options.SerializerOptions.Converters.Add(new JsonStringEnumConverter());
});
builder.Services.AddCors(options =>
{
    options.AddPolicy("web", policy => policy
        .WithOrigins(builder.Configuration["Frontend:Origin"] ?? "http://localhost:5173")
        .AllowAnyHeader()
        .AllowAnyMethod());
});
builder.Services.AddDbContext<LumenCaseDbContext>(options =>
    options.UseSqlite(builder.Configuration.GetConnectionString("LumenCase") ?? "Data Source=lumencase.db"));
builder.Services.AddScoped<ICaseWorkflowService, CaseWorkflowService>();
builder.Services.AddScoped<IPracticeScenarioService, PracticeScenarioService>();
builder.Services.AddSingleton<IExtractionService, SyntheticExtractionService>();

var app = builder.Build();

app.UseExceptionHandler();
app.UseCors("web");

await using (var scope = app.Services.CreateAsyncScope())
{
    var db = scope.ServiceProvider.GetRequiredService<LumenCaseDbContext>();
    await db.Database.EnsureCreatedAsync();
    await LumenCaseSeedData.InitializeAsync(db);
}

app.MapGet("/health", () => Results.Ok(new { status = "ok", service = "LumenCase API" }));
app.MapLumenCaseEndpoints();

app.Run();

public partial class Program;
