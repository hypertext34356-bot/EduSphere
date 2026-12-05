using EduSphere.Core.Simulation;
using EduSphere.Core.Geometry3D;
using EduSphere.Core.Bridge;

var builder = WebApplication.CreateBuilder(args);
// Messages are small. Refuse anything bigger before it is read into memory.
builder.WebHost.ConfigureKestrel(options =>
options.Limits.MaxRequestBodySize = 4 * 1024 * 1024);

// Only accept requests addressed to this computer.
builder.Configuration["AllowedHosts"] = "localhost";

var app = builder.Build();

var session = new BoardSession(
    Path.Combine(app.Environment.ContentRootPath, "lesson.edus"));
var gate = new Lock();

app.UseDefaultFiles();
app.UseStaticFiles();

app.MapPost("/api/message", async (HttpRequest request) =>
{
    // Requiring JSON stops other websites from posting simple forms here.
    if (!request.HasJsonContentType())
        return Results.StatusCode(StatusCodes.Status415UnsupportedMediaType);

    using var reader = new StreamReader(request.Body);
    string message = await reader.ReadToEndAsync();

    lock (gate)
    {
        return Results.Content(session.Handle(message), "application/json");
    }
});

app.MapGet("/api/solid", (
    string kind, double a, double b, double c,
    bool cut, double position, double tilt, double gap) =>
{
    try
    {
        return Results.Json(
            SolidScene.Build(kind, a, b, c, cut, position, tilt, gap));
    }
    catch (ArgumentException ex)
    {
        return Results.BadRequest(ex.Message);
    }
});

app.MapPost("/api/circuit", (LabPart[] parts) =>
{
    try
    {
        return Results.Json(CircuitLab.Solve(parts));
    }
    catch (Exception ex) when (ex is ArgumentException or InvalidOperationException)
    {
        return Results.BadRequest(ex.Message);
    }
});

app.Run("http://localhost:5100");