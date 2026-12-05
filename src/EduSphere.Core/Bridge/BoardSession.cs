using System.Text.Json;
using EduSphere.Core.Commands;
using EduSphere.Core.Documents;
using EduSphere.Core.Geometry;
using EduSphere.Core.Ink;
using EduSphere.Core.Persistence;
using EduSphere.Core.Recognition;

namespace EduSphere.Core.Bridge;

/// <summary>
/// Handles one JSON message at a time. The host chooses the file path,
/// so the screen cannot read or write arbitrary files.
/// </summary>
public sealed partial class BoardSession(string lessonPath, string title = "Untitled lesson")
{
    private LessonDocument _document = new(title);
    private Guid _activePageId = Guid.Empty;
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
        _selectedId = null;

        switch (type)
        {
            case "getState":
                break;

            case "addPage":
                AddPage();
                break;

            case "setActivePage":
                SetActivePage(root.GetProperty("payload"));
                break;

            case "renamePage":
                RenamePage(root.GetProperty("payload"));
                break;

            case "deletePage":
                DeletePage(root.GetProperty("payload"));
                break;

            case "addLayer":
                AddLayer(root.GetProperty("payload"));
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

            case "erase":
                Erase(root.GetProperty("payload"));
                break;

            case "recognizeShape":
                RecognizeShape(root.GetProperty("payload"));
                break;

            case "select":
                Select(root.GetProperty("payload"));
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
                _activePageId = _document.Pages[0].Id;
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
        var item = FindObject(layer, payload);
        var m = Numbers(payload.GetProperty("matrix"));

        if (m.Length != 6)
            throw new ArgumentException("A matrix needs 6 numbers.");

        var change = new Transform2D(m[0], m[1], m[2], m[3], m[4], m[5]);
        _history.Execute(new TransformObjectCommand(item, change));
    }

    private void Erase(JsonElement payload)
    {
        var layer = FindLayer(payload);
        var values = Numbers(payload.GetProperty("points"));

        if (values.Length % 2 != 0)
            throw new ArgumentException("Point data is incomplete.");

        var path = Enumerable.Range(0, values.Length / 2)
            .Select(i => new Vector2D(values[2 * i], values[2 * i + 1]))
            .ToArray();

        var remaining = AreaEraser.Erase(
            layer.Objects, path, payload.GetProperty("radius").GetDouble());

        if (remaining is not null)
            _history.Execute(new ReplaceObjectsCommand(layer, "Erase", remaining));
    }

    private void RecognizeShape(JsonElement payload)
    {
        var layer = FindLayer(payload);

        if (FindObject(layer, payload) is not StrokeObject stroke)
            throw new InvalidOperationException("Only a pen stroke can be recognized.");

        if (ShapeRecognizer.Recognize(stroke) is not { } match)
            return;
        
        match.Shape.Colour = stroke.Colour;
        match.Shape.Thickness = stroke.Thickness;

        var items = layer.Objects.ToArray();
        items[layer.IndexOf(stroke.Id)] = match.Shape;

        _history.Execute(new ReplaceObjectsCommand(layer, "Recognize shape", items));
    }

    private static BoardObject FindObject(Layer layer, JsonElement payload) =>
        layer.Find(payload.GetProperty("objectId").GetGuid())
            ?? throw new InvalidOperationException("Object not found.");

    private static double[] Numbers(JsonElement array) =>
        array.EnumerateArray().Select(v => v.GetDouble()).ToArray();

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
        if (!_document.Pages.Any(p => p.Id == _activePageId))
            _activePageId = _document.Pages[0].Id;

        using var lesson = JsonDocument.Parse(LessonSerializer.Serialize(_document));

        return new
        {
            canUndo = _history.CanUndo,
            canRedo = _history.CanRedo,
            selectedId = _selectedId,
            activePageId = _activePageId,
            graphs = Graphs(),
            lesson = lesson.RootElement.Clone()
        };
    }
    private static string Reply(int id, bool ok, object? result, string? error) =>
        JsonSerializer.Serialize(new { id, ok, result, error });
}