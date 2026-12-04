using EduSphere.Core.Documents;

namespace EduSphere.Core.Bridge;

public sealed partial class BoardSession
{
    /// <summary>Curve points for each graph, so the screen only draws them.</summary>
    private Dictionary<string, double[][]> Graphs() =>
        _document.Pages
            .SelectMany(p => p.Layers)
            .SelectMany(l => l.Objects)
            .OfType<GraphObject>()
            .ToDictionary(
                g => g.Id.ToString(),
                g => g.Curves()
                    .Select(c => c.SelectMany(p => new[] { p.X, p.Y }).ToArray())
                    .ToArray());
}