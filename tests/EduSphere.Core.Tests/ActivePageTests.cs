using System.Text.Json;
using EduSphere.Core.Bridge;
using Xunit;

namespace EduSphere.Core.Tests;

public class ActivePageTests
{
    private readonly BoardSession _session = new("unused.edus");

    private JsonElement Send(string type, object? payload = null)
    {
        string reply = _session.Handle(
            JsonSerializer.Serialize(new { id = 1, type, payload }));

        using var document = JsonDocument.Parse(reply);
        return document.RootElement.GetProperty("result").Clone();
    }

    [Fact]
    public void RedoDeleteLeavesAValidActivePage()
    {
        var pageId = Send("addPage").GetProperty("activePageId").GetGuid();
        Send("deletePage", new { pageId });
        Send("undo");
        Send("setActivePage", new { pageId });

        var state = Send("redo");

        var remaining = state.GetProperty("lesson").GetProperty("pages")[0]
            .GetProperty("id").GetGuid();
        Assert.Equal(remaining, state.GetProperty("activePageId").GetGuid());
    }
}