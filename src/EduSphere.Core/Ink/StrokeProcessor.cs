using EduSphere.Core.Geometry;

namespace EduSphere.Core.Ink;

public static class StrokeProcessor
{
    /// <summary>Removes points that barely change the shape (Ramer-Douglas-Peucker).</summary>
    public static IReadOnlyList<Vector2D> Simplify(
        IReadOnlyList<Vector2D> points, double tolerance = 1)
    {
        ArgumentNullException.ThrowIfNull(points);
        ArgumentOutOfRangeException.ThrowIfNegative(tolerance);

        if (points.Count < 3)
            return points.ToArray();

        var keep = new bool[points.Count];
        keep[0] = keep[^1] = true;

        var ranges = new Stack<(int First, int Last)>();
        ranges.Push((0, points.Count - 1));

        while (ranges.Count > 0)
        {
            var (first, last) = ranges.Pop();
            var chord = new LineSegment2D(points[first], points[last]);
            double farthest = tolerance;
            int index = -1;

            for (int i = first + 1; i < last; i++)
            {
                double distance = chord.DistanceTo(points[i]);
                if (distance > farthest)
                {
                    farthest = distance;
                    index = i;
                }
            }

            if (index < 0)
                continue;

            keep[index] = true;
            ranges.Push((first, index));
            ranges.Push((index, last));
        }

        return points.Where((_, i) => keep[i]).ToArray();
    }

    /// <summary>Rounds corners (Chaikin), keeping both end points.</summary>
    public static IReadOnlyList<Vector2D> Smooth(
        IReadOnlyList<Vector2D> points, int iterations = 2)
    {
        ArgumentNullException.ThrowIfNull(points);

        if (iterations < 0 || iterations > 5)
            throw new ArgumentOutOfRangeException(nameof(iterations));

        var current = points.ToArray();

        for (int pass = 0; pass < iterations && current.Length >= 3; pass++)
        {
            var next = new List<Vector2D> { current[0] };

            for (int i = 0; i < current.Length - 1; i++)
            {
                var a = current[i];
                var b = current[i + 1];
                next.Add(a * 0.75 + b * 0.25);
                next.Add(a * 0.25 + b * 0.75);
            }

            next.Add(current[^1]);
            current = next.ToArray();
        }

        return current;
    }
}