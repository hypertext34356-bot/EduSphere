
using System.Text.Json;
using EduSphere.Core.Bridge;
using Xunit;

namespace EduSphere.Core.Tests;

public class LayerBridgeTests
{
    private static JsonElement Send(
        BoardSession session,
        string type,
        object? payload = null)
    {
        var message = JsonSerializer.Serialize(new
        {
            id = 1,
            type,
            payload
        });

        using var document = JsonDocument.Parse(session.Handle(message));
        return document.RootElement.Clone();
    }

    private static JsonElement Result(JsonElement response) =>
        response.GetProperty("result");

    private static JsonElement[] Layers(JsonElement response) =>
        Result(response)
            .GetProperty("lesson")
            .GetProperty("pages")[0]
            .GetProperty("layers")
            .EnumerateArray()
            .Select(layer => layer.Clone())
            .ToArray();

    private static Guid ActivePageId(JsonElement response) =>
        Result(response).GetProperty("activePageId").GetGuid();

    [Fact]
    public void InitialPageContainsOneLayer()
    {
        var session = new BoardSession("unused.edus");

        var response = Send(session, "getState");
        var layers = Layers(response);

        Assert.True(response.GetProperty("ok").GetBoolean());
        Assert.Single(layers);
        Assert.Equal("Layer 1", layers[0].GetProperty("name").GetString());
    }

    [Fact]
    public void AddLayerCreatesLayerOnRequestedPage()
    {
        var session = new BoardSession("unused.edus");

        var initial = Send(session, "getState");
        var pageId = ActivePageId(initial);

        var response = Send(session, "addLayer", new
        {
            pageId,
            name = "Diagrams"
        });

        var layers = Layers(response);

        Assert.True(response.GetProperty("ok").GetBoolean());
        Assert.Equal(2, layers.Length);
        Assert.Equal("Diagrams", layers[1].GetProperty("name").GetString());
        Assert.True(layers[1].GetProperty("isVisible").GetBoolean());
    }

    [Fact]
    public void ObjectsCanBeAddedToTheSelectedLayer()
    {
        var session = new BoardSession("unused.edus");

        var initial = Send(session, "getState");
        var pageId = ActivePageId(initial);

        var addedLayer = Send(session, "addLayer", new
        {
            pageId,
            name = "Diagrams"
        });

        var layers = Layers(addedLayer);
        var secondLayerId = layers[1].GetProperty("id").GetGuid();

        var objectId = Guid.NewGuid();

        var addedObject = Send(session, "addObject", new
        {
            pageId,
            layerId = secondLayerId,
            @object = new
            {
                type = "circle",
                id = objectId,
                transform = new double[] { 1, 0, 0, 1, 0, 0 },
                x = 10,
                y = 10,
                radius = 5
            }
        });

        Assert.True(addedObject.GetProperty("ok").GetBoolean());

        var updatedLayers = Layers(addedObject);

        Assert.Equal(
            0,
            updatedLayers[0].GetProperty("objects").GetArrayLength());

        Assert.Equal(
            1,
            updatedLayers[1].GetProperty("objects").GetArrayLength());

        Assert.Equal(
            objectId,
            updatedLayers[1].GetProperty("objects")[0]
                .GetProperty("id").GetGuid());
    }

    [Fact]
    public void UndoAndRedoRestoreTheSameLayer()
    {
        var session = new BoardSession("unused.edus");

        var initial = Send(session, "getState");
        var pageId = ActivePageId(initial);

        var added = Send(session, "addLayer", new
        {
            pageId,
            name = "Notes"
        });

        var originalLayerId = Layers(added)[1]
            .GetProperty("id").GetGuid();

        var undone = Send(session, "undo");

        Assert.True(undone.GetProperty("ok").GetBoolean());
        Assert.Single(Layers(undone));

        var redone = Send(session, "redo");
        var restoredLayers = Layers(redone);

        Assert.True(redone.GetProperty("ok").GetBoolean());
        Assert.Equal(2, restoredLayers.Length);
        Assert.Equal(
            originalLayerId,
            restoredLayers[1].GetProperty("id").GetGuid());
    }

    [Fact]
    public void SaveAndLoadPreservesAddedLayers()
    {
        var folder = Directory.CreateTempSubdirectory();

        try
        {
            var path = Path.Combine(folder.FullName, "layers.edus");
            var session = new BoardSession(path);

            var initial = Send(session, "getState");
            var pageId = ActivePageId(initial);

            var added = Send(session, "addLayer", new
            {
                pageId,
                name = "Teacher notes"
            });

            Assert.True(added.GetProperty("ok").GetBoolean());
            Assert.True(Send(session, "save")
                .GetProperty("ok").GetBoolean());

            var reopened = new BoardSession(path);
            var loaded = Send(reopened, "load");
            var layers = Layers(loaded);

            Assert.True(loaded.GetProperty("ok").GetBoolean());
            Assert.Equal(2, layers.Length);
            Assert.Equal(
                "Teacher notes",
                layers[1].GetProperty("name").GetString());
        }
        finally
        {
            folder.Delete(recursive: true);
        }
    }
}
