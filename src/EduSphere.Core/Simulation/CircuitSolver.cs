namespace EduSphere.Core.Simulation;

/// <summary>Steady DC circuits, solved by modified nodal analysis.</summary>
public static class CircuitSolver
{
    // A tiny leak to ground keeps disconnected points solvable.
    private const double Leak = 1e-12;

    public static IReadOnlyDictionary<string, ComponentReading> Solve(
        IReadOnlyList<CircuitComponent> parts)
    {
        ArgumentNullException.ThrowIfNull(parts);
        Validate(parts);

        if (parts.Count == 0)
            return new Dictionary<string, ComponentReading>();

        string ground = parts.FirstOrDefault(p => p.Kind == ComponentKind.Battery)?.NodeB
            ?? parts[0].NodeB;

        var nodes = parts.SelectMany(p => new[] { p.NodeA, p.NodeB })
            .Distinct()
            .Where(n => n != ground)
            .Select((name, index) => (name, index))
            .ToDictionary(n => n.name, n => n.index);

        // Parts with a fixed voltage need their current as an extra unknown.
        var sources = parts.Where(IsSource).ToList();

        int size = nodes.Count + sources.Count;
        var matrix = new double[size, size];
        var right = new double[size];

        for (int i = 0; i < nodes.Count; i++)
            matrix[i, i] = Leak;

        foreach (var part in parts.Where(p => p.Kind == ComponentKind.Resistor))
        {
            int a = Index(part.NodeA);
            int b = Index(part.NodeB);
            double g = 1 / part.Value;

            Add(a, a, g);
            Add(b, b, g);
            Add(a, b, -g);
            Add(b, a, -g);
        }

        for (int i = 0; i < sources.Count; i++)
        {
            var part = sources[i];
            int row = nodes.Count + i;
            int a = Index(part.NodeA);
            int b = Index(part.NodeB);

            Add(a, row, 1);
            Add(b, row, -1);
            Add(row, a, 1);
            Add(row, b, -1);
            right[row] = part.Kind == ComponentKind.Battery ? part.Value : 0;
        }

        var solution = SolveLinear(matrix, right);
        var readings = new Dictionary<string, ComponentReading>();

        foreach (var part in parts)
        {
            double voltage = Potential(part.NodeA) - Potential(part.NodeB);

            double current = part.Kind == ComponentKind.Resistor
                ? voltage / part.Value
                : IsSource(part)
                    ? solution[nodes.Count + sources.IndexOf(part)]
                    : 0;

            readings[part.Id] = new ComponentReading(Clean(voltage), Clean(current));
        }

        return readings;

        int Index(string node) => nodes.TryGetValue(node, out int i) ? i : -1;

        double Potential(string node) => Index(node) is var i && i >= 0 ? solution[i] : 0;

        void Add(int row, int column, double value)
        {
            if (row >= 0 && column >= 0)
                matrix[row, column] += value;
        }
    }

    private static bool IsSource(CircuitComponent p) =>
        p.Kind is ComponentKind.Battery or ComponentKind.Ammeter ||
        (p.Kind == ComponentKind.Switch && p.IsClosed);

    private static double Clean(double value) => Math.Abs(value) < 1e-9 ? 0 : value;

    private static void Validate(IReadOnlyList<CircuitComponent> parts)
    {
        if (parts.Select(p => p.Id).Distinct().Count() != parts.Count)
            throw new ArgumentException("Each part needs a unique id.");

        foreach (var part in parts)
        {
            if (!double.IsFinite(part.Value))
                throw new ArgumentOutOfRangeException(nameof(parts), "Values must be finite.");

            if (part.Kind == ComponentKind.Resistor && part.Value <= 0)
                throw new ArgumentOutOfRangeException(
                    nameof(parts), "Resistance must be above zero.");
        }
    }

    /// <summary>Gaussian elimination with partial pivoting.</summary>
    private static double[] SolveLinear(double[,] a, double[] b)
    {
        int n = b.Length;

        for (int column = 0; column < n; column++)
        {
            int pivot = column;
            for (int row = column + 1; row < n; row++)
            {
                if (Math.Abs(a[row, column]) > Math.Abs(a[pivot, column]))
                    pivot = row;
            }

            if (Math.Abs(a[pivot, column]) < 1e-14)
                throw new InvalidOperationException(
                    "Short circuit, or a loop containing only batteries and wires.");

            for (int k = 0; k < n; k++)
                (a[column, k], a[pivot, k]) = (a[pivot, k], a[column, k]);
            (b[column], b[pivot]) = (b[pivot], b[column]);

            for (int row = column + 1; row < n; row++)
            {
                double factor = a[row, column] / a[column, column];

                for (int k = column; k < n; k++)
                    a[row, k] -= factor * a[column, k];
                b[row] -= factor * b[column];
            }
        }

        var x = new double[n];

        for (int row = n - 1; row >= 0; row--)
        {
            double sum = b[row];
            for (int k = row + 1; k < n; k++)
                sum -= a[row, k] * x[k];
            x[row] = sum / a[row, row];
        }

        return x;
    }
}