using System.Text.Json;
using EduSphere.Core.Bridge;
using Xunit;

namespace EduSphere.Core.Tests;

public class RenamePageTests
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

    private static JsonElement[] Pages(JsonElement response) =>
        Result(response)
            .GetProperty("lesson")
            .GetProperty("pages")
            .EnumerateArray()
            .Select(page => page.Clone())
            .ToArray();

    private static Guid FirstPageId(JsonElement response) =>
        Pages(response)[0].GetProperty("id").GetGuid();

    private static string FirstPageName(JsonElement response) =>
        Pages(response)[0].GetProperty("name").GetString()!;

    [Fact]
    public void RenamePageChangesPageName()
    {
        var session = new BoardSession("unused.edus");

        var initial = Send(session, "getState");
        var pageId = FirstPageId(initial);

        var response = Send(session, "renamePage", new
        {
            pageId,
            name = "Introduction"
        });

        Assert.True(response.GetProperty("ok").GetBoolean());
        Assert.Equal("Introduction", FirstPageName(response));
    }

    [Fact]
    public void RenamePageTrimsWhitespace()
    {
        var session = new BoardSession("unused.edus");
        var pageId = FirstPageId(Send(session, "getState"));

        var response = Send(session, "renamePage", new
        {
            pageId,
            name = "  Mathematics  "
        });

        Assert.True(response.GetProperty("ok").GetBoolean());
        Assert.Equal("Mathematics", FirstPageName(response));
    }

    [Fact]
    public void RenamePageSupportsUndoAndRedo()
    {
        var session = new BoardSession("unused.edus");
        var initial = Send(session, "getState");
        var pageId = FirstPageId(initial);

        Send(session, "renamePage", new
        {
            pageId,
            name = "New title"
        });

        var renamed = Send(session, "getState");
        Assert.Equal("New title", FirstPageName(renamed));

        var undo = Send(session, "undo");

        Assert.True(undo.GetProperty("ok").GetBoolean());
        Assert.Equal("Page 1", FirstPageName(undo));

        var redo = Send(session, "redo");

        Assert.True(redo.GetProperty("ok").GetBoolean());
        Assert.Equal("New title", FirstPageName(redo));
    }

    [Fact]
    public void RenamePageRejectsEmptyName()
    {
        var session = new BoardSession("unused.edus");
        var pageId = FirstPageId(Send(session, "getState"));

        var response = Send(session, "renamePage", new
        {
            pageId,
            name = "   "
        });

        Assert.False(response.GetProperty("ok").GetBoolean());

        var current = Send(session, "getState");
        Assert.Equal("Page 1", FirstPageName(current));
    }

    [Fact]
    public void RenamePageRejectsNameLongerThan80Characters()
    {
        var session = new BoardSession("unused.edus");
        var pageId = FirstPageId(Send(session, "getState"));

        var response = Send(session, "renamePage", new
        {
            pageId,
            name = new string('A', 81)
        });

        Assert.False(response.GetProperty("ok").GetBoolean());
        Assert.Equal(
            "Page 1",
            FirstPageName(Send(session, "getState")));
    }

    [Fact]
    public void RenamePageRejectsUnknownPage()
    {
        var session = new BoardSession("unused.edus");

        var response = Send(session, "renamePage", new
        {
            pageId = Guid.NewGuid(),
            name = "Unknown"
        });

        Assert.False(response.GetProperty("ok").GetBoolean());
    }

    [Fact]
    public void RenamePageIsPersistedWhenLessonIsSaved()
    {
        var folder = Directory.CreateTempSubdirectory();

        try
        {
            var path = Path.Combine(folder.FullName, "rename.edus");
            var session = new BoardSession(path);

            var initial = Send(session, "getState");
            var pageId = FirstPageId(initial);

            var rename = Send(session, "renamePage", new
            {
                pageId,
                name = "Final Review"
            });

            Assert.True(rename.GetProperty("ok").GetBoolean());

            var save = Send(session, "save");
            Assert.True(save.GetProperty("ok").GetBoolean());

            var reopened = new BoardSession(path);
            var load = Send(reopened, "load");

            Assert.True(load.GetProperty("ok").GetBoolean());
            Assert.Equal("Final Review", FirstPageName(load));
        }
        finally
        {
            folder.Delete(recursive: true);
        }
    }
}