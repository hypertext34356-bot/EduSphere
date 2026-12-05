using EduSphere.Core.Geometry;

namespace EduSphere.Core.Documents;

public sealed class Page
{
    private readonly List<Layer> _layers = [];

    public Page(string name, Guid? id = null)
    {
        Id = id ?? Guid.NewGuid();
        Name = name;
        AddLayer("Layer 1");
    }

    public Guid Id { get; }
    public string Name { get; set; }
    public IReadOnlyList<Layer> Layers => _layers.AsReadOnly();

    public Layer AddLayer(string name)
    {
        var layer = new Layer(name);
        _layers.Add(layer);
        return layer;
    }

    internal void InsertLayer(int index, Layer layer)
    {
        ArgumentNullException.ThrowIfNull(layer);

        if (index < 0 || index > _layers.Count)
            throw new ArgumentOutOfRangeException(nameof(index));

        if (_layers.Any(existing => existing.Id == layer.Id))
            throw new InvalidOperationException("This layer is already on the page.");

        _layers.Insert(index, layer);
    }

    public bool RemoveLayer(Guid id)
    {
        if (_layers.Count == 1)
            throw new InvalidOperationException("A page needs at least one layer.");

        return _layers.RemoveAll(l => l.Id == id) > 0;
    }

    /// <summary>Used when loading a saved lesson.</summary>
    internal void RestoreLayers(IReadOnlyCollection<Layer> layers)
    {
        if (layers.Count == 0)
            throw new InvalidOperationException("A page needs at least one layer.");

        _layers.Clear();
        _layers.AddRange(layers);
    }

    public BoardObject? FindObject(Guid id) =>
        _layers.Select(l => l.Find(id)).FirstOrDefault(o => o is not null);

    /// <summary>Box around all visible objects, or null if there are none.</summary>
    public BoundingBox2D? ContentBounds()
    {
        BoundingBox2D? result = null;

        foreach (var item in _layers.Where(l => l.IsVisible).SelectMany(l => l.Objects))
            result = result is { } box ? box.Union(item.Bounds) : item.Bounds;

        return result;
    }
}