namespace EduSphere.Core.Simulation;

public sealed record LabPart(
    string Id, string Kind, string From, string To,
    double Value = 0, bool Closed = true);

/// <summary>Turns a drawn circuit into one the solver understands.</summary>
public static class CircuitLab
{
    public static IReadOnlyDictionary<string, ComponentReading> Solve(
        IReadOnlyList<LabPart> parts)
    {
        ArgumentNullException.ThrowIfNull(parts);

        if (parts.Count > 200)
            throw new ArgumentException("The circuit has too many parts.");

        if (parts.Any(p => p?.Id is null || p.Kind is null || p.From is null || p.To is null))
            throw new ArgumentException("A part is incomplete.");

        // Points joined by wires are electrically one point.
        var parent = new Dictionary<string, string>();

        string Find(string node)
        {
            while (parent.TryGetValue(node, out var next))
                node = next;
            return node;
        }

        foreach (var wire in parts.Where(p => p.Kind == "wire"))
        {
            var a = Find(wire.From);
            var b = Find(wire.To);
            if (a != b)
                parent[a] = b;
        }

        var components = new List<CircuitComponent>();
        var bypassed = new List<string>();

        foreach (var part in parts.Where(p => p.Kind != "wire"))
        {
            var a = Find(part.From);
            var b = Find(part.To);

            // A wire across an ammeter or switch takes all the current.
            if (a == b && (part.Kind == "ammeter" || (part.Kind == "switch" && part.Closed)))
            {
                bypassed.Add(part.Id);
                continue;
            }

            components.Add(part.Kind switch
            {
                "battery" => CircuitComponent.Battery(part.Id, a, b, part.Value),
                "resistor" => CircuitComponent.Resistor(part.Id, a, b, part.Value),
                "ammeter" => CircuitComponent.Ammeter(part.Id, a, b),
                "switch" => CircuitComponent.Switch(part.Id, a, b, part.Closed),
                _ => throw new ArgumentException($"Unknown part: {part.Kind}")
            });
        }

        var readings = new Dictionary<string, ComponentReading>(
            CircuitSolver.Solve(components));

        foreach (var id in bypassed)
            readings[id] = new ComponentReading(0, 0);

        return readings;
    }
}