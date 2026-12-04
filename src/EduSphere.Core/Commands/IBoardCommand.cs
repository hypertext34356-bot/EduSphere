namespace EduSphere.Core.Commands;

/// <summary>A reversible change to the lesson.</summary>
public interface IBoardCommand
{
    string Name { get; }
    void Execute();
    void Undo();
}