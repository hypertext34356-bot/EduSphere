using System.Text.Json;
using EduSphere.Core.Geometry;
using EduSphere.Core.Selection;

namespace EduSphere.Core.Bridge;

public sealed partial class BoardSession
{
    private Guid? _selectedId;

    private void Select(JsonElement payload)
    {
        var pageId = payload.GetProperty("pageId").GetGuid();
        var page = _document.Pages.FirstOrDefault(p => p.Id == pageId)
            ?? throw new InvalidOperationException("Page not found.");

        var point = new Vector2D(
            payload.GetProperty("x").GetDouble(),
            payload.GetProperty("y").GetDouble());

        _selectedId = HitTester.HitTest(page, point, 8)?.Id;
    }
}