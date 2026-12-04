using System.Text.Json;
using EduSphere.Core.Bridge;
using Xunit;

namespace EduSphere.Core.Tests;

public class SelectBridgeTests
{
    private readonly BoardSession _session = new("unused.edus");
    private readonly Guid _pageId;
    private readonly Guid _layerId;
    private readonly Guid _objectId = Guid.NewGuid();

    public SelectBridgeTests()
    {
        var page = Send("getState").GetProperty("lesson").GetProperty("pages")[0];
        _pageId = page.GetProperty("id").GetGuid();
        _layerId = page.GetProperty("layers")[0].GetProperty("id").GetGuid();

        Send("addObject", new
        {
            pageId = _pageId,
            layerId = _layerId,
            @object = new
            {
                type = "line",
                id = _objectId,
                transform = new double[] { 1, 0, 0, 1, 0, 0 },
                points = new double[] { 0, 0, 100, 0 }
            }
        });
    }

    private JsonElement Send(string type, object? payload = null)
    {
        string reply = _session.Handle(
            JsonSerializer.Serialize(new { id = 1, type, payload }));

        using var document = JsonDocument.Parse(reply);
        return document.RootElement.GetProperty("result").Clone();
    }

    private Guid? Select(double x, double y)
    {
        var id = Send("select", new { pageId = _pageId, x, y })
            .GetProperty("selectedId");

        return id.ValueKind == JsonValueKind.Null ? null : id.GetGuid();
    }

    [Fact]
    public void SelectFindsObject() => Assert.Equal(_objectId, Select(50, 3));

    [Fact]
    public void SelectMissReturnsNull() => Assert.Null(Select(50, 60));

    [Fact]
    public void NextMessageClearsSelection()
    {
        Select(50, 0);

        Assert.Equal(JsonValueKind.Null,
            Send("getState").GetProperty("selectedId").ValueKind);
    }

    [Fact]
    public void MovedObjectIsFoundAtNewPlace()
    {
        Send("transformObject", new
        {
            pageId = _pageId,
            layerId = _layerId,
            objectId = _objectId,
            matrix = new double[] { 1, 0, 0, 1, 0, 200 }
        });

        Assert.Null(Select(50, 0));
        Assert.Equal(_objectId, Select(50, 200));
    }
}