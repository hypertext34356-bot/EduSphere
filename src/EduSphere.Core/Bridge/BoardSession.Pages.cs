
using System.Text.Json;
using EduSphere.Core.Commands;

namespace EduSphere.Core.Bridge;

public sealed partial class BoardSession
{
    private void AddPage()
    {
        var page = _document.AddPage();
        _activePageId = page.Id;
    }

    private void SetActivePage(JsonElement payload)
    {
        var pageId = payload.GetProperty("pageId").GetGuid();

        if (!_document.Pages.Any(page => page.Id == pageId))
            throw new InvalidOperationException("Page not found.");

        _activePageId = pageId;
    }

    private void RenamePage(JsonElement payload)
    {
        var pageId = payload.GetProperty("pageId").GetGuid();
        var name = payload.GetProperty("name").GetString();

        if (name is null)
            throw new ArgumentException("Page name is required.");

        var page = _document.Pages.FirstOrDefault(
            candidate => candidate.Id == pageId);

        if (page is null)
            throw new InvalidOperationException("Page not found.");

        _history.Execute(new RenamePageCommand(page, name));
    }

    private void DeletePage(JsonElement payload)
    {
        var pageId = payload.GetProperty("pageId").GetGuid();

        var index = _document.Pages
            .ToList()
            .FindIndex(page => page.Id == pageId);

        if (index < 0)
            throw new InvalidOperationException("Page not found.");

        if (_document.Pages.Count <= 1)
            throw new InvalidOperationException(
                "A lesson must have at least one page.");

        var wasActive = _activePageId == pageId;

        _history.Execute(
            new DeletePageCommand(_document, pageId));

        if (wasActive)
        {
            var remainingPages = _document.Pages;

            _activePageId = remainingPages[
                Math.Min(index, remainingPages.Count - 1)
            ].Id;
        }
    }
}
