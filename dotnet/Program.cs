using System.Text.Json.Nodes;

var baseUrl = Environment.GetEnvironmentVariable("ORBISTATS_BASE_URL") ?? throw new Exception("Set ORBISTATS_BASE_URL");
var key = Environment.GetEnvironmentVariable("ORBISTATS_KEY") ?? throw new Exception("Set ORBISTATS_KEY");

using var http = new HttpClient { Timeout = TimeSpan.FromSeconds(15) };
http.DefaultRequestHeaders.Add("X-Customer-Key", key);

var json = File.Exists("state.json") ? File.ReadAllText("state.json") : """{"cursor":0,"records":{}}""";

while (true)
{
    var full = false;
    try
    {
        var state = JsonNode.Parse(json)!;   // parsed fresh each pass, so a failed page changes nothing
        var records = state["records"]!.AsObject();
        var page = JsonNode.Parse(await http.GetStringAsync(
            $"{baseUrl}/api/customer/provider-data?limit=1000&since={state["cursor"]}"))!;
        var messages = page["messages"]!.AsArray();
        foreach (var m in messages)
        {
            var id = $"{m!["data"]!["orbistatsId"]}:{m["data"]!["dataType"]}";
            var order = (m["version"] ?? m["id"])!.GetValue<long>();
            if (records[id] is { } old && order <= old["order"]!.GetValue<long>()) continue;
            records[id] = new JsonObject { ["order"] = order, ["data"] = m["data"]!.DeepClone() };
        }
        if (page["cursor"] is { } next) state["cursor"] = next.DeepClone();
        File.WriteAllText("state.tmp", state.ToJsonString());
        File.Move("state.tmp", "state.json", overwrite: true);
        json = state.ToJsonString();
        full = messages.Count == 1000;
    }
    catch (HttpRequestException e) when (e.StatusCode is System.Net.HttpStatusCode.Unauthorized or System.Net.HttpStatusCode.Forbidden)
    { Console.Error.WriteLine("Check your key"); return 1; }
    catch (Exception e) { Console.Error.WriteLine(e.Message); }
    if (!full) await Task.Delay(5000);
}
