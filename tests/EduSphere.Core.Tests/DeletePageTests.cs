
using System.Text.Json;
using EduSphere.Core.Bridge;
using Xunit;

namespace EduSphere.Core.Tests;

public class DeletePageTests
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

    private static Guid ActivePageId(JsonElement response) =>
        Result(response).GetProperty("activePageId").GetGuid();

    private static Guid PageId(JsonElement page) =>
        page.GetProperty("id").GetGuid();

    private static int ObjectCount(JsonElement page) =>
        page.GetProperty("layers")[0]
            .GetProperty("objects")
            .GetArrayLength();

    [Fact]
    public void DeletePageRemovesActivePageAndActivatesNextPage()
    {
        var session = new BoardSession("unused.edus");

        Send(session, "addPage");
        var added = Send(session, "addPage");

        var pagesBefore = Pages(added);
        var deletedPageId = PageId(pagesBefore[2]);
        var expectedActivePageId = PageId(pagesBefore[1]);

        var response = Send(session, "deletePage", new
        {
            pageId = deletedPageId
        });

        Assert.True(response.GetProperty("ok").GetBoolean());
        Assert.Equal(2, Pages(response).Length);
        Assert.Equal(expectedActivePageId, ActivePageId(response));
    }

    [Fact]
    public void DeleteInactivePageKeepsCurrentActivePage()
    {
        var session = new BoardSession("unused.edus");

        var first = Pages(Send(session, "getState"))[0];
        var firstPageId = PageId(first);

        var added = Send(session, "addPage");
        var secondPageId = PageId(Pages(added)[1]);

        Send(session, "setActivePage", new
        {
            pageId = firstPageId
        });

        var response = Send(session, "deletePage", new
        {
            pageId = secondPageId
        });

        Assert.True(response.GetProperty("ok").GetBoolean());
        Assert.Single(Pages(response));
        Assert.Equal(firstPageId, ActivePageId(response));
    }

    [Fact]
    public void DeletePageCannotRemoveLastRemainingPage()
    {
        var session = new BoardSession("unused.edus");

        var initial = Send(session, "getState");
        var pageId = PageId(Pages(initial)[0]);

        var response = Send(session, "deletePage", new
        {
            pageId
        });

        Assert.False(response.GetProperty("ok").GetBoolean());

        var current = Send(session, "getState");

        Assert.Single(Pages(current));
        Assert.Equal(pageId, PageId(Pages(current)[0]));
    }

    [Fact]
    public void DeletePageRejectsUnknownPage()
    {
        var session = new BoardSession("unused.edus");

        var response = Send(session, "deletePage", new
        {
            pageId = Guid.NewGuid()
        });

        Assert.False(response.GetProperty("ok").GetBoolean());
        Assert.Single(Pages(Send(session, "getState")));
    }

    [Fact]
    public void DeletePageSupportsUndoAndRedo()
    {
        var session = new BoardSession("unused.edus");

        Send(session, "addPage");
        var added = Send(session, "addPage");

        var originalPages = Pages(added);
        var deletedPageId = PageId(originalPages[1]);

        var deleted = Send(session, "deletePage", new
        {
            pageId = deletedPageId
        });

        Assert.True(deleted.GetProperty("ok").GetBoolean());
        Assert.Equal(2, Pages(deleted).Length);

        var undo = Send(session, "undo");

        Assert.True(undo.GetProperty("ok").GetBoolean());
        Assert.Equal(3, Pages(undo).Length);
        Assert.Equal(
            deletedPageId,
            PageId(Pages(undo)[1]));

        var redo = Send(session, "redo");

        Assert.True(redo.GetProperty("ok").GetBoolean());
        Assert.Equal(2, Pages(redo).Length);
        Assert.DoesNotContain(
            Pages(redo),
            page => PageId(page) == deletedPageId);
    }

    [Fact]
    public void UndoDeleteRestoresPageContents()
    {
        var session = new BoardSession("unused.edus");

        var added = Send(session, "addPage");
        var page = Pages(added)[1];

        var pageId = PageId(page);
        var layerId = page.GetProperty("layers")[0]
            .GetProperty("id")
            .GetGuid();

        var objectId = Guid.NewGuid();

        var addObject = Send(session, "addObject", new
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

        Assert.True(addObject.GetProperty("ok").GetBoolean());

        Send(session, "deletePage", new { pageId });

        var undo = Send(session, "undo");
        var restoredPage = Pages(undo)
            .Single(candidate => PageId(candidate) == pageId);

        Assert.Equal(1, ObjectCount(restoredPage));
        Assert.Equal(
            objectId,
            restoredPage.GetProperty("layers")[0]
                .GetProperty("objects")[0]
                .GetProperty("id")
                .GetGuid());
    }

    [Fact]
    public void SaveAndLoadPreservesDeletedPageState()
    {
        var folder = Directory.CreateTempSubdirectory();

        try
        {
            var path = Path.Combine(folder.FullName, "delete-page.edus");
            var session = new BoardSession(path);

            Send(session, "addPage");
            var added = Send(session, "addPage");
            var deletedPageId = PageId(Pages(added)[1]);

            var delete = Send(session, "deletePage", new
            {
                pageId = deletedPageId
            });

            Assert.True(delete.GetProperty("ok").GetBoolean());

            var save = Send(session, "save");
            Assert.True(save.GetProperty("ok").GetBoolean());

            var reopened = new BoardSession(path);
            var load = Send(reopened, "load");

            Assert.True(load.GetProperty("ok").GetBoolean());
            Assert.Equal(2, Pages(load).Length);
            Assert.DoesNotContain(
                Pages(load),
                page => PageId(page) == deletedPageId);
        }
        finally
        {
            folder.Delete(recursive: true);
        }
    }
}
