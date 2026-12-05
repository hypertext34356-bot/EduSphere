using System.Text.RegularExpressions;

namespace EduSphere.Core.Documents;

/// <summary>
/// Pen colours are kept as "#rrggbb" and nothing else, so no other text can
/// reach the lesson file or the screen through a colour field.
/// </summary>
public static partial class InkColour
{
    // \z, not $: "$" would also accept a trailing newline.
    [GeneratedRegex(@"^#[0-9a-fA-F]{6}\z")]
    private static partial Regex Pattern();

    /// <summary>
    /// Returns null (automatic) or the colour in lower case.
    /// Throws for anything that is not exactly #rrggbb.
    /// </summary>
    public static string? Validate(string? colour)
    {
        if (colour is null)
            return null;

        if (!Pattern().IsMatch(colour))
            throw new ArgumentException("A colour must look like #rrggbb.", nameof(colour));

        return colour.ToLowerInvariant();
    }
}
