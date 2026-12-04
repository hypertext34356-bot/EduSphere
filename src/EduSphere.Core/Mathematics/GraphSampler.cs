using EduSphere.Core.Geometry;

namespace EduSphere.Core.Mathematics;

public static class GraphSampler
{
    /// <summary>
    /// Returns separate curve pieces in math coordinates (Y points up).
    /// The curve breaks where it is undefined or leaves the Y range.
    /// </summary>
    public static IReadOnlyList<IReadOnlyList<Vector2D>> Sample(
        MathExpression expression,
        double xMin, double xMax,
        double yMin, double yMax,
        int count = 500)
    {
        ArgumentNullException.ThrowIfNull(expression);
        ArgumentOutOfRangeException.ThrowIfLessThan(count, 2);

        if (xMin >= xMax || yMin >= yMax)
            throw new ArgumentException("Each minimum must be below its maximum.");

        var pieces = new List<IReadOnlyList<Vector2D>>();
        var current = new List<Vector2D>();

        for (int i = 0; i < count; i++)
        {
            double x = xMin + (xMax - xMin) * i / (count - 1);
            double y = expression.Evaluate(x);

            if (double.IsFinite(y) && y >= yMin && y <= yMax)
                current.Add(new Vector2D(x, y));
            else
                Flush();
        }

        Flush();
        return pieces;

        void Flush()
        {
            if (current.Count >= 2)
                pieces.Add(current.ToArray());
            current.Clear();
        }
    }
}