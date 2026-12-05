
using EduSphere.Core.Documents;

namespace EduSphere.Core.Commands;

public sealed class AddLayerCommand(
    Page page,
    Layer layer,
    int index) : IBoardCommand
{
    public string Name => "Add layer";

    public void Execute() => page.InsertLayer(index, layer);

    public void Undo()
    {
        if (!page.RemoveLayer(layer.Id))
            throw new InvalidOperationException("The layer is no longer on this page.");
    }
}
