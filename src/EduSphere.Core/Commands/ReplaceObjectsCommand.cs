using EduSphere.Core.Documents;

namespace EduSphere.Core.Commands;

/// <summary>Swaps a layer's contents as a single undo step.</summary>
public sealed class ReplaceObjectsCommand(
    Layer layer, string name, IReadOnlyList<BoardObject> after) : IBoardCommand
{
    private BoardObject[] _before = [];

    public string Name => name;

    public void Execute()
    {
        _before = layer.Objects.ToArray();
        Fill(after);
    }

    public void Undo() => Fill(_before);

    private void Fill(IReadOnlyList<BoardObject> items)
    {
        foreach (var old in layer.Objects.ToArray())
            layer.Remove(old.Id);

        foreach (var item in items)
            layer.Add(item);
    }
}