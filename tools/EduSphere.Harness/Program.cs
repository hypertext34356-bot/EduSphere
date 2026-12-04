using EduSphere.Core.Bridge;

var session = new BoardSession("harness-lesson.edus");

while (Console.ReadLine() is { } line)
{
    if (!string.IsNullOrWhiteSpace(line))
        Console.WriteLine(session.Handle(line));
}