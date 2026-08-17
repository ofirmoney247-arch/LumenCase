using System.Text.Json.Serialization;
using LumenCase.Api.Data;
using LumenCase.Api.Endpoints;
using LumenCase.Api.Services;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);

if (int.TryParse(Environment.GetEnvironmentVariable("PORT"), out var port) && port > 0)
{
    builder.WebHost.UseUrls($"http://0.0.0.0:{port}");
}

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

var webRoot = Path.Combine(app.Environment.ContentRootPath, "wwwroot");
var hasBuiltWebClient = File.Exists(Path.Combine(webRoot, "index.html"));

app.UseExceptionHandler();
app.UseCors("web");

if (hasBuiltWebClient)
{
    app.UseDefaultFiles();
    app.UseStaticFiles();
}

await using (var scope = app.Services.CreateAsyncScope())
{
    var db = scope.ServiceProvider.GetRequiredService<LumenCaseDbContext>();
    await db.Database.EnsureCreatedAsync();
    await LumenCaseSeedData.InitializeAsync(db);
}

app.MapGet("/health", () => Results.Ok(new { status = "ok", service = "LumenCase API" }));
app.MapLumenCaseEndpoints();

if (hasBuiltWebClient)
{
    app.MapFallbackToFile("index.html");
}

app.Run();

public partial class Program;
