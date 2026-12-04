using System.Text.Json;
using EduSphere.Core.Commands;
using EduSphere.Core.Documents;
using EduSphere.Core.Geometry;
using EduSphere.Core.Persistence;

namespace EduSphere.Core.Bridge;

/// <summary>
/// Handles one JSON message at a time. The host chooses the file path,
/// so the screen cannot read or write arbitrary files.
/// </summary>
public sealed class BoardSession(string lessonPath, string title = "Untitled lesson")
{
    private LessonDocument _document = new(title);
    private CommandHistory _history = new();

    public string Handle(string message)
    {
        int id = 0;
        try
        {
            using var json = JsonDocument.Parse(message);
            var root = json.RootElement;
            id = root.GetProperty("id").GetInt32();
            Apply(root.GetProperty("type").GetString(), root);

            return Reply(id, true, State(), null);
        }
        catch (Exception ex) when (ex is JsonException or KeyNotFoundException
            or InvalidOperationException or ArgumentException or FormatException
            or InvalidDataException or NotSupportedException or IOException
            or UnauthorizedAccessException)
        {
            return Reply(id, false, null, ex.Message);
        }
    }

    private void Apply(string? type, JsonElement root)
    {
        switch (type)
        {
            case "getState":
                break;
            case "addObject":
                AddObject(root.GetProperty("payload"));
                break;
            case "removeObject":
                RemoveObject(root.GetProperty("payload"));
                break;
            case "transformObject":
                TransformObject(root.GetProperty("payload"));
                break;
            case "undo":
                _history.Undo();
                break;
            case "redo":
                _history.Redo();
                break;
            case "save":
                LessonSerializer.Save(_document, lessonPath);
                break;
            case "load":
                _document = LessonSerializer.Load(lessonPath);
                _history = new CommandHistory();
                break;
            default:
                throw new NotSupportedException($"Unknown message type: {type}");
        }
    }

    private void AddObject(JsonElement payload)
    {
        var layer = FindLayer(payload);
        var item = LessonSerializer.ParseObject(payload.GetProperty("object"));

        if (_document.Pages.Any(p => p.FindObject(item.Id) is not null))
            throw new InvalidOperationException("An object with this id already exists.");

        _history.Execute(new AddObjectCommand(layer, item));
    }

    private void RemoveObject(JsonElement payload)
    {
        var layer = FindLayer(payload);
        var objectId = payload.GetProperty("objectId").GetGuid();

        _history.Execute(new RemoveObjectCommand(layer, objectId));
    }

    private void TransformObject(JsonElement payload)
    {
        var layer = FindLayer(payload);
        var item = layer.Find(payload.GetProperty("objectId").GetGuid())
            ?? throw new InvalidOperationException("Object not found.");

        var m = payload.GetProperty("matrix")
            .EnumerateArray().Select(v => v.GetDouble()).ToArray();

        if (m.Length != 6)
            throw new ArgumentException("A matrix needs 6 numbers.");

        var change = new Transform2D(m[0], m[1], m[2], m[3], m[4], m[5]);
        _history.Execute(new TransformObjectCommand(item, change));
    }

    private Layer FindLayer(JsonElement payload)
    {
        var pageId = payload.GetProperty("pageId").GetGuid();
        var layerId = payload.GetProperty("layerId").GetGuid();

        return _document.Pages.FirstOrDefault(p => p.Id == pageId)?
                   .Layers.FirstOrDefault(l => l.Id == layerId)
               ?? throw new InvalidOperationException("Page or layer not found.");
    }

    private object State()
    {
        using var lesson = JsonDocument.Parse(LessonSerializer.Serialize(_document));

        return new
        {
            canUndo = _history.CanUndo,
            canRedo = _history.CanRedo,
            lesson = lesson.RootElement.Clone()
        };
    }

    private static string Reply(int id, bool ok, object? result, string? error) =>
        JsonSerializer.Serialize(new { id, ok, result, error });
}