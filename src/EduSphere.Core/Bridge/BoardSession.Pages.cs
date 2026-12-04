using System.Text.Json;
using EduSphere.Core.Commands;
using EduSphere.Core.Documents;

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
}