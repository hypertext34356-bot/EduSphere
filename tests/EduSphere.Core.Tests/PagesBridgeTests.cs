using System.Text.Json;
using EduSphere.Core.Bridge;
using Xunit;

namespace EduSphere.Core.Tests;

public class PagesBridgeTests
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

    private static Guid ActivePageId(JsonElement response) =>
        Result(response).GetProperty("activePageId").GetGuid();

    private static JsonElement[] Pages(JsonElement response) =>
        Result(response).GetProperty("lesson")
            .GetProperty("pages")
            .EnumerateArray()
            .Select(page => page.Clone())
            .ToArray();

    private static Guid AddCircle(
        BoardSession session,
        Guid pageId,
        Guid layerId)
    {
        var objectId = Guid.NewGuid();

        var response = Send(session, "addObject", new
        {
            pageId,
            layerId,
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

        Assert.True(response.GetProperty("ok").GetBoolean());

        return objectId;
    }

    private static int ObjectCount(JsonElement page) =>
        page.GetProperty("layers")[0]
            .GetProperty("objects")
            .GetArrayLength();

    [Fact]
    public void InitialStateUsesFirstPageAsActivePage()
    {
        var session = new BoardSession("unused.edus");

        var response = Send(session, "getState");
        var pages = Pages(response);

        Assert.Single(pages);
        Assert.Equal(
            pages[0].GetProperty("id").GetGuid(),
            ActivePageId(response));
    }

    [Fact]
    public void AddPageCreatesAndActivatesNewPage()
    {
        var session = new BoardSession("unused.edus");

        var initial = Send(session, "getState");
        var firstPageId = Pages(initial)[0].GetProperty("id").GetGuid();

        var response = Send(session, "addPage");
        var pages = Pages(response);

        Assert.True(response.GetProperty("ok").GetBoolean());
        Assert.Equal(2, pages.Length);

        var secondPageId = pages[1].GetProperty("id").GetGuid();

        Assert.NotEqual(firstPageId, secondPageId);
        Assert.Equal(secondPageId, ActivePageId(response));
        Assert.Equal("Page 2", pages[1].GetProperty("name").GetString());
    }

    [Fact]
    public void SwitchingPagesPreservesEachPagesObjects()
    {
        var session = new BoardSession("unused.edus");

        var initial = Send(session, "getState");
        var firstPage = Pages(initial)[0];

        var firstPageId = firstPage.GetProperty("id").GetGuid();
        var firstLayerId = firstPage.GetProperty("layers")[0]
            .GetProperty("id").GetGuid();

        AddCircle(session, firstPageId, firstLayerId);

        var addedPage = Send(session, "addPage");
        var secondPage = Pages(addedPage)[1];

        var secondPageId = secondPage.GetProperty("id").GetGuid();
        var secondLayerId = secondPage.GetProperty("layers")[0]
            .GetProperty("id").GetGuid();

        AddCircle(session, secondPageId, secondLayerId);

        var switched = Send(session, "setActivePage", new
        {
            pageId = firstPageId
        });

        var pages = Pages(switched);

        Assert.True(switched.GetProperty("ok").GetBoolean());
        Assert.Equal(firstPageId, ActivePageId(switched));
        Assert.Equal(2, pages.Length);
        Assert.Equal(1, ObjectCount(pages[0]));
        Assert.Equal(1, ObjectCount(pages[1]));
    }

    [Fact]
    public void SwitchingToUnknownPageReturnsErrorAndKeepsCurrentPage()
    {
        var session = new BoardSession("unused.edus");

        var initial = Send(session, "getState");
        var originalPageId = ActivePageId(initial);

        var response = Send(session, "setActivePage", new
        {
            pageId = Guid.NewGuid()
        });

        Assert.False(response.GetProperty("ok").GetBoolean());

        var current = Send(session, "getState");

        Assert.Equal(originalPageId, ActivePageId(current));
    }

    [Fact]
    public void SaveAndLoadPreservesPagesAndSelectsFirstPage()
    {
        var folder = Directory.CreateTempSubdirectory();

        try
        {
            var path = Path.Combine(folder.FullName, "pages.edus");
            var session = new BoardSession(path);

            var initial = Send(session, "getState");
            var firstPageId = Pages(initial)[0].GetProperty("id").GetGuid();

            var addedPage = Send(session, "addPage");
            Assert.Equal(2, Pages(addedPage).Length);

            var save = Send(session, "save");
            Assert.True(save.GetProperty("ok").GetBoolean());

            var reopened = new BoardSession(path);
            var load = Send(reopened, "load");
            var pages = Pages(load);

            Assert.True(load.GetProperty("ok").GetBoolean());
            Assert.Equal(2, pages.Length);
            Assert.Equal(firstPageId, ActivePageId(load));
            Assert.Equal(
                firstPageId,
                pages[0].GetProperty("id").GetGuid());
        }
        finally
        {
            folder.Delete(recursive: true);
        }
    }
}