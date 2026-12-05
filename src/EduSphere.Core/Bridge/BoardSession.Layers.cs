
using System.Text.Json;
using EduSphere.Core.Commands;
using EduSphere.Core.Documents;

namespace EduSphere.Core.Bridge;

public sealed partial class BoardSession
{
    private void AddLayer(JsonElement payload)
    {
        var pageId = payload.GetProperty("pageId").GetGuid();
        var name = payload.GetProperty("name").GetString();

        var page = _document.Pages.FirstOrDefault(
            candidate => candidate.Id == pageId);

        if (page is null)
            throw new InvalidOperationException("Page not found.");

        if (string.IsNullOrWhiteSpace(name))
            throw new ArgumentException("Layer name is required.");

        name = name.Trim();

        if (name.Length > 80)
            throw new ArgumentException("Layer name cannot exceed 80 characters.");

        var layer = new Layer(name);
        _history.Execute(
            new AddLayerCommand(page, layer, page.Layers.Count));
    }
}
