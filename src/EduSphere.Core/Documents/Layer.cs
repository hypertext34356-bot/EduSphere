namespace EduSphere.Core.Documents;

/// <summary>Objects are drawn in list order; the last one is on top.</summary>
public sealed class Layer(string name, Guid? id = null)
{
    private readonly List<BoardObject> _objects = [];

    public Guid Id { get; } = id ?? Guid.NewGuid();
    public string Name { get; set; } = name;
    public bool IsVisible { get; set; } = true;
    public IReadOnlyList<BoardObject> Objects => _objects.AsReadOnly();

    public void Add(BoardObject item) => Insert(_objects.Count, item);

    public void Insert(int index, BoardObject item)
    {
        ArgumentNullException.ThrowIfNull(item);

        if (Find(item.Id) is not null)
            throw new InvalidOperationException("This object is already in the layer.");

        _objects.Insert(index, item);
    }

    public BoardObject? Find(Guid id) => _objects.Find(o => o.Id == id);

    public int IndexOf(Guid id) => _objects.FindIndex(o => o.Id == id);

    public bool Remove(Guid id) => _objects.RemoveAll(o => o.Id == id) > 0;
}