using System.Text;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Primitives;

namespace Jellyfin.Plugin.PhoneSubtitles;

/// <summary>
/// Jellyfin has no way for a plugin to add to the user menu, so this adds a small script to the web app's
/// start page as it is sent. No file on the server is changed, and removing the plugin removes the link.
/// </summary>
public class ProfileLink : IStartupFilter
{
    private static readonly string Tag =
        $"<script defer src=\"../PhoneSubs/profile-link.js?v={typeof(ProfileLink).Assembly.GetName().Version}\"></script>";

    public Action<IApplicationBuilder> Configure(Action<IApplicationBuilder> next) => app =>
    {
        app.Use(AddScript);
        next(app);
    };

    private static async Task AddScript(HttpContext context, RequestDelegate next)
    {
        var path = context.Request.Path.Value ?? string.Empty;
        if (!HttpMethods.IsGet(context.Request.Method)
            || !(path.EndsWith("/web/", StringComparison.OrdinalIgnoreCase) || path.EndsWith("/web/index.html", StringComparison.OrdinalIgnoreCase)))
        {
            await next(context).ConfigureAwait(false);
            return;
        }

        // Ask for the whole, uncompressed page. A browser may hold a copy from before the plugin was installed.
        foreach (var header in new[] { "Accept-Encoding", "Range", "If-Range", "If-None-Match", "If-Modified-Since" })
        {
            context.Request.Headers.Remove(header);
        }

        var response = context.Response;
        var original = response.Body;
        using var buffer = new MemoryStream();
        response.Body = buffer;
        try
        {
            await next(context).ConfigureAwait(false);
        }
        finally
        {
            response.Body = original;
        }

        var body = buffer.ToArray();
        if (response.StatusCode == StatusCodes.Status200OK
            && response.ContentType?.StartsWith("text/html", StringComparison.OrdinalIgnoreCase) == true
            && StringValues.IsNullOrEmpty(response.Headers.ContentEncoding))
        {
            var html = Encoding.UTF8.GetString(body);
            var end = html.LastIndexOf("</body>", StringComparison.OrdinalIgnoreCase);
            if (end >= 0)
            {
                body = Encoding.UTF8.GetBytes(html.Insert(end, Tag));
                response.ContentLength = body.Length;

                // These describe the unchanged file, and would keep the link in browsers after the plugin is removed.
                response.Headers.Remove("ETag");
                response.Headers.Remove("Last-Modified");
            }
        }

        if (body.Length > 0)
        {
            await original.WriteAsync(body, context.RequestAborted).ConfigureAwait(false);
        }
    }
}
