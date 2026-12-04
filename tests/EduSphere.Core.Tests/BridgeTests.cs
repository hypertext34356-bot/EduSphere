using System.Text.Json;
using EduSphere.Core.Bridge;
using Xunit;

namespace EduSphere.Core.Tests;

public class BridgeTests
{
    private readonly BoardSession _session = new("unused.edus");
    private readonly Guid _pageId;
    private readonly Guid _layerId;

    public BridgeTests()
    {
        var page = Send("getState").GetProperty("result")
            .GetProperty("lesson").GetProperty("pages")[0];

        _pageId = page.GetProperty("id").GetGuid();
        _layerId = page.GetProperty("layers")[0].GetProperty("id").GetGuid();
    }

    private static JsonElement Parse(string json)
    {
        using var document = JsonDocument.Parse(json);
        return document.RootElement.Clone();
    }

    private static JsonElement Send(BoardSession session, string type, object? payload = null) =>
        Parse(session.Handle(JsonSerializer.Serialize(new { id = 7, type, payload })));

    private JsonElement Send(string type, object? payload = null) =>
        Send(_session, type, payload);

    private JsonElement Add(Guid objectId) => Send("addObject", new
    {
        pageId = _pageId,
        layerId = _layerId,
        @object = new
        {
            type = "circle",
            id = objectId,
            transform = new double[] { 1, 0, 0, 1, 0, 0 },
            x = 0,
            y = 0,
            radius = 5
        }
    });

    private static JsonElement Objects(JsonElement response) =>
        response.GetProperty("result").GetProperty("lesson")
            .GetProperty("pages")[0].GetProperty("layers")[0].GetProperty("objects");

    [Fact]
    public void StateHasPageAndLayer()
    {
        Assert.NotEqual(Guid.Empty, _pageId);
        Assert.NotEqual(Guid.Empty, _layerId);
    }

    [Fact]
    public void AddObjectAppearsInState()
    {
        var response = Add(Guid.NewGuid());

        Assert.True(response.GetProperty("ok").GetBoolean());
        Assert.Equal(1, Objects(response).GetArrayLength());
    }

    [Fact]
    public void UndoRemovesAddedObject()
    {
        Add(Guid.NewGuid());

        Assert.Equal(0, Objects(Send("undo")).GetArrayLength());
    }

    [Fact]
    public void TransformMovesObject()
    {
        var objectId = Guid.NewGuid();
        Add(objectId);

        var response = Send("transformObject", new
        {
            pageId = _pageId,
            layerId = _layerId,
            objectId,
            matrix = new double[] { 1, 0, 0, 1, 10, 20 }
        });

        var transform = Objects(response)[0].GetProperty("transform");
        Assert.Equal(10, transform[4].GetDouble(), 9);
        Assert.Equal(20, transform[5].GetDouble(), 9);
    }

    [Fact]
    public void RemoveObjectDeletesIt()
    {
        var objectId = Guid.NewGuid();
        Add(objectId);

        var response = Send("removeObject",
            new { pageId = _pageId, layerId = _layerId, objectId });

        Assert.Equal(0, Objects(response).GetArrayLength());
    }

    [Fact]
    public void DuplicateIdIsRejected()
    {
        var objectId = Guid.NewGuid();
        Add(objectId);

        Assert.False(Add(objectId).GetProperty("ok").GetBoolean());
    }

    [Fact]
    public void UnknownTypeReturnsErrorWithSameId()
    {
        var response = Send("dance");

        Assert.False(response.GetProperty("ok").GetBoolean());
        Assert.Equal(7, response.GetProperty("id").GetInt32());
    }

    [Fact]
    public void InvalidJsonDoesNotCrash() =>
        Assert.False(Parse(_session.Handle("{oops")).GetProperty("ok").GetBoolean());

    [Fact]
    public void SaveThenLoadRestoresLesson()
    {
        var folder = Directory.CreateTempSubdirectory();
        try
        {
            string path = Path.Combine(folder.FullName, "bridge.edus");
            var first = new BoardSession(path, "Saved lesson");
            Assert.True(Send(first, "save").GetProperty("ok").GetBoolean());

            var response = Send(new BoardSession(path), "load");

            Assert.Equal("Saved lesson", response.GetProperty("result")
                .GetProperty("lesson").GetProperty("title").GetString());
        }
        finally
        {
            folder.Delete(recursive: true);
        }
    }
}