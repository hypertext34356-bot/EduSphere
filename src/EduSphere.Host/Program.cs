using EduSphere.Core.Bridge;

var builder = WebApplication.CreateBuilder(args);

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

app.Run("http://localhost:5100");