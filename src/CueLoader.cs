using System.Collections.Concurrent;
using System.Text.Json;
using System.Text.RegularExpressions;
using MediaBrowser.Controller.Entities;
using MediaBrowser.Controller.MediaEncoding;

namespace Jellyfin.Plugin.PhoneSubtitles;

/// <summary>
/// Reads subtitle tracks. Extracting one from a large file can take minutes, so the work carries on when a
/// request gives up, and phones asking for the same track share it.
/// </summary>
public partial class CueLoader(ISubtitleEncoder subtitles)
{
    private readonly ConcurrentDictionary<(string Source, int Index), Lazy<Task<List<Cue>>>> _running = new();

    public Task<List<Cue>> Load(BaseItem item, string mediaSourceId, int index)
    {
        var key = (mediaSourceId, index);
        return _running.GetOrAdd(key, k => new Lazy<Task<List<Cue>>>(() => Task.Run(async () =>
        {
            try
            {
                return await Read(item, mediaSourceId, index).ConfigureAwait(false);
            }
            finally
            {
                // Jellyfin keeps the extracted file, so later requests are quick without a cache here.
                _running.TryRemove(k, out _);
            }
        }))).Value;
    }

    private async Task<List<Cue>> Read(BaseItem item, string mediaSourceId, int index)
    {
        var data = await subtitles.GetSubtitles(item, mediaSourceId, index, "json", 0, 0, true, CancellationToken.None).ConfigureAwait(false);
        await using (data.ConfigureAwait(false))
        {
            using var doc = await JsonDocument.ParseAsync(data).ConfigureAwait(false);
            return ReadCues(doc);
        }
    }

    internal static string Clean(string text)
    {
        // Vector drawings in ASS files are shapes, not words.
        if (Drawing().IsMatch(text))
        {
            return string.Empty;
        }

        text = Tags().Replace(text, string.Empty).Replace("\\N", "\n", StringComparison.Ordinal)
            .Replace("\\n", "\n", StringComparison.Ordinal).Replace("\\h", " ", StringComparison.Ordinal);
        return string.Join('\n', System.Net.WebUtility.HtmlDecode(text)
            .Split('\n', StringSplitOptions.TrimEntries | StringSplitOptions.RemoveEmptyEntries));
    }

    private static List<Cue> ReadCues(JsonDocument doc)
    {
        var cues = new List<Cue>();
        foreach (var e in doc.RootElement.GetProperty("TrackEvents").EnumerateArray())
        {
            var text = Clean(e.GetProperty("Text").GetString() ?? string.Empty);
            if (text.Length > 0)
            {
                cues.Add(new Cue(
                    e.GetProperty("StartPositionTicks").GetInt64() / TimeSpan.TicksPerMillisecond,
                    e.GetProperty("EndPositionTicks").GetInt64() / TimeSpan.TicksPerMillisecond,
                    text));
            }
        }

        // Styled files often stack the same line several times to draw outlines and shadows.
        return cues.Distinct().OrderBy(c => c.S).ToList();
    }

    [GeneratedRegex(@"\{[^}]*\\p[1-9]")]
    private static partial Regex Drawing();

    [GeneratedRegex(@"\{\\[^}]*\}|</?(?:i|b|u|s|c|v|font|ruby|rt)(?:[ .][^>]*)?>", RegexOptions.IgnoreCase)]
    private static partial Regex Tags();
}
