using System.Text.Json;
using EduSphere.Core.Documents;

namespace EduSphere.Core.Persistence;

public static partial class LessonSerializer
{
    /// <summary>Reads one object in the same shape as the lesson file.</summary>
    internal static BoardObject ParseObject(JsonElement element)
    {
        var options = new JsonSerializerOptions
        {
            PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
            RespectNullableAnnotations = true,
            RespectRequiredConstructorParameters = true,
            AllowOutOfOrderMetadataProperties = true
        };

        return FromDto(Required(element.Deserialize<ObjectDto>(options)));
    }
}