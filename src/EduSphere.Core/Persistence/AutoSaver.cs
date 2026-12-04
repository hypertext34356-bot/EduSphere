using EduSphere.Core.Commands;
using EduSphere.Core.Documents;

namespace EduSphere.Core.Persistence;

/// <summary>
/// Tracks changes made through CommandHistory.
/// The app will call SaveIfNeeded on a timer.
/// </summary>
public sealed class AutoSaver : IDisposable
{
    private readonly LessonDocument _document;
    private readonly CommandHistory _history;
    private readonly string _path;

    public AutoSaver(LessonDocument document, CommandHistory history, string path)
    {
        _document = document;
        _history = history;
        _path = path;
        _history.Changed += MarkChanged;
    }

    public bool HasUnsavedChanges { get; private set; }

    public bool SaveIfNeeded()
    {
        if (!HasUnsavedChanges)
            return false;

        LessonSerializer.Save(_document, _path);
        HasUnsavedChanges = false;
        return true;
    }

    public void Dispose() => _history.Changed -= MarkChanged;

    private void MarkChanged() => HasUnsavedChanges = true;
}