using System.Text.Json;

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
}