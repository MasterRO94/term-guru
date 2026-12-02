var TTL = 10000;
var memo = new Map();
var MAKEFILES = ["GNUmakefile", "makefile", "Makefile"];

function joinPath(base, path, home) {
  if (!path) return base;
  if (path === "~" || path.startsWith("~/")) return (home || "") + path.slice(1);
  if (path.startsWith("/")) return path;
  return base.replace(/\/+$/, "") + "/" + path.replace(/^\.\//, "");
}

function unquote(value) {
  return value.replace(/^(["'])(.*)\1$/, "$2");
}

// Rules like `web.%:` whose recipe runs `$(MAKE) -C apps/web $*` forward `web.<target>` to another makefile.
function proxyDirectory(recipe) {
  if (!/\$\*/.test(recipe)) return null;
  if (!/\$[({]MAKE[)}]|(^|[\s@;&|-])make\s/.test(recipe)) return null;
  var match = /(?:-C\s*|--directory[=\s]+)("[^"]*"|'[^']*'|[^\s;&|]+)/.exec(recipe);
  if (!match) return null;
  var dir = unquote(match[1]);
  return dir.includes("$") ? null : dir;
}

// Help-style comments repeat the target: `# @command db.migrate [args]   Run migrations`.
function cleanDescription(text, name) {
  var rest = text.replace(/^@\w+\s+/, "");
  if (rest.startsWith(name + " ")) rest = rest.slice(name.length).replace(/^\s*\[[^\]]*\]/, "");
  return rest.replace(/\s+/g, " ").trim();
}

async function readMakefiles(exec, dir, files, depth) {
  var source = await exec({ command: "cat", args: files, cwd: dir });
  var text = source.stdout || "";
  if (depth >= 2) return text;
  var included = [];
  for (var match of text.matchAll(/^-?s?include[ \t]+(.+)$/gm)) {
    for (var path of match[1].trim().split(/\s+/)) {
      if (!/[$*?[]/.test(path)) included.push(path);
    }
  }
  if (included.length === 0) return text;
  return text + "\n" + (await readMakefiles(exec, dir, included, depth + 1));
}

function parseMakefile(text) {
  var lines = text.split("\n");
  var targets = new Map();
  var proxies = [];
  var comments = [];
  for (var i = 0; i < lines.length; i++) {
    var line = lines[i];
    if (/^#/.test(line)) {
      comments.push(line.replace(/^#+\s*/, ""));
      continue;
    }
    var rule = /^([^\t#=:][^#=:]*?):(?!=)(:?)(.*)$/.exec(line);
    var above = comments.join(" ").trim();
    comments = [];
    if (!rule || /^:?=/.test(rule[3])) continue;
    var inline = /\s#+[ \t]*(.+)$/.exec(rule[3]);
    var description = inline ? inline[1].trim() : above;
    for (var name of rule[1].trim().split(/\s+/)) {
      if (!name || name.startsWith(".") || name.includes("$")) continue;
      var percent = name.indexOf("%");
      if (percent < 0) {
        if (!targets.get(name)) targets.set(name, cleanDescription(description, name));
        continue;
      }
      if (percent === 0 || percent !== name.length - 1) continue;
      var recipe = [];
      for (var j = i + 1; j < lines.length && (lines[j].startsWith("\t") || lines[j].trim() === ""); j++) {
        recipe.push(lines[j]);
      }
      var dir = proxyDirectory(recipe.join("\n"));
      if (dir) proxies.push({ prefix: name.slice(0, -1), dir: dir, description: description });
    }
  }
  return { targets: targets, proxies: proxies };
}

// `make -qp` also lists targets from included makefiles; only its `# Files` section holds real targets.
function databaseTargets(output) {
  var names = new Set();
  var inFiles = false;
  var skipNext = false;
  for (var line of output.split("\n")) {
    if (line === "# Files") { inFiles = true; continue; }
    if (!inFiles) continue;
    if (line === "# Not a target:") { skipNext = true; continue; }
    var match = /^([a-zA-Z0-9][^$#\/\t=:]*):(?!=)/.exec(line);
    if (match && !skipNext) {
      for (var name of match[1].trim().split(/\s+/)) {
        if (name && !name.includes("%")) names.add(name);
      }
    }
    if (line !== "") skipNext = false;
  }
  return names;
}

async function remember(key, produce) {
  var hit = memo.get(key);
  if (hit && Date.now() - hit.at < TTL) return hit.value;
  var value = await produce();
  if (memo.size > 100) memo.clear();
  memo.set(key, { at: Date.now(), value: value });
  return value;
}

function parsedMakefiles(exec, dir, file) {
  return remember("text\0" + dir + "\0" + (file || ""), async () =>
    parseMakefile(await readMakefiles(exec, dir, file ? [file] : MAKEFILES, 0)));
}

// `make -qp` is the slow part, so it runs only when a directory's own targets are listed.
function allTargets(exec, dir, file) {
  return remember("db\0" + dir + "\0" + (file || ""), async () => {
    var parsed = await parsedMakefiles(exec, dir, file);
    var database = await exec({ command: "make", args: ["-qp"].concat(file ? ["-f", file] : []), cwd: dir });
    var skip = new Set(MAKEFILES.concat(file ? [file] : []));
    var targets = [];
    for (var [name, description] of parsed.targets) {
      if (!skip.has(name)) targets.push({ name: name, description: description });
    }
    for (var listed of databaseTargets(database.stdout || "")) {
      if (!parsed.targets.has(listed) && !skip.has(listed)) targets.push({ name: listed, description: "" });
    }
    return targets;
  });
}

async function suggestTargets(exec, dir, file, word, outer, home, depth) {
  var parsed = await parsedMakefiles(exec, dir, file);
  if (depth < 3) {
    for (var proxy of parsed.proxies) {
      if (!word.startsWith(proxy.prefix)) continue;
      var local = [...parsed.targets]
        .filter(([name]) => name.startsWith(proxy.prefix))
        .map(([name, description]) => target(outer + name, description));
      var forwarded = await suggestTargets(exec, joinPath(dir, proxy.dir, home), null,
        word.slice(proxy.prefix.length), outer + proxy.prefix, home, depth + 1);
      return local.concat(forwarded.map((item) => {
        if (!item.description) item.description = "Target in " + proxy.dir;
        return item;
      }));
    }
  }
  var items = (await allTargets(exec, dir, file)).map((t) => target(outer + t.name, t.description));
  for (var proxy of parsed.proxies) {
    var name = outer + proxy.prefix;
    items.push({
      name: name,
      displayName: name + "…",
      insertValue: name,
      description: proxy.description || "Targets in " + proxy.dir,
      icon: "📂",
      priority: 79,
    });
  }
  return items;
}

function target(name, description) {
  return { name: name, description: description || "Make target", icon: "🎯", priority: 80 };
}

var targetsGenerator = {
  custom: async (tokens, exec, context) => {
    var home = (context.environmentVariables || {}).HOME;
    var dir = context.currentWorkingDirectory;
    var file = null;
    var typed = new Set();
    var words = tokens.slice(1, -1);
    for (var i = 0; i < words.length; i++) {
      var word = words[i];
      var value;
      if ((value = /^(?:-C|--directory=)(.+)$/.exec(word))) dir = joinPath(dir, value[1], home);
      else if (word === "-C" || word === "--directory") dir = joinPath(dir, words[++i], home);
      else if ((value = /^(?:-f|--file=|--makefile=)(.+)$/.exec(word))) file = value[1];
      else if (word === "-f" || word === "--file" || word === "--makefile") file = words[++i];
      else if (!word.startsWith("-")) typed.add(word);
    }
    var items = await suggestTargets(exec, dir, file, tokens[tokens.length - 1] || "", "", home, 0);
    return items.filter((item) => !typed.has(item.name));
  },
  // Results depend on the proxy prefix in the word, so re-run once a separator like `.` is typed or erased.
  trigger: (next, previous) => next.replace(/[A-Za-z0-9]/g, "").length !== previous.replace(/[A-Za-z0-9]/g, "").length,
};

var spec = {
  name: "make",
  description: "Maintain program dependencies",
  args: { name: "target", isVariadic: true, isOptional: true, generators: targetsGenerator },
  options: [
    { name: ["-j", "--jobs"], description: "Allow N jobs at once", args: { name: "N", isOptional: true } },
    { name: ["-f", "--file", "--makefile"], description: "Read FILE as a makefile", args: { name: "file", template: "filepaths" } },
    { name: ["-C", "--directory"], description: "Change to DIRECTORY before doing anything", args: { name: "directory", template: "folders" } },
    { name: ["-B", "--always-make"], description: "Unconditionally make all targets" },
    { name: ["-e", "--environment-overrides"], description: "Environment variables override makefiles" },
    { name: ["-h", "--help"], description: "Print this message and exit" },
    { name: ["-i", "--ignore-errors"], description: "Ignore errors from commands" },
    { name: ["-k", "--keep-going"], description: "Keep going when some targets can't be made" },
    { name: ["-L", "--check-symlink-times"], description: "Use the latest mtime between symlinks and target" },
    { name: ["-n", "--just-print", "--dry-run", "--recon"], description: "Don't actually run any commands; just print them" },
    { name: ["-p", "--print-data-base"], description: "Print make's internal database" },
    { name: ["-q", "--question"], description: "Run no commands; exit status says if up to date" },
    { name: ["-r", "--no-builtin-rules"], description: "Disable the built-in implicit rules" },
    { name: ["-R", "--no-builtin-variables"], description: "Disable the built-in variable settings" },
    { name: ["-s", "--silent", "--quiet"], description: "Don't echo commands" },
    { name: ["-t", "--touch"], description: "Touch targets instead of remaking them" },
    { name: ["-v", "--version"], description: "Print the version number of make and exit" },
    { name: ["-w", "--print-directory"], description: "Print the current directory" },
    { name: "--no-print-directory", description: "Turn off -w, even if it was turned on implicitly" },
    { name: "-d", description: "Print lots of debugging information" },
    { name: "--debug", description: "Print various types of debugging information" },
    { name: ["-I", "--include-dir"], description: "Search DIRECTORY for included makefiles", args: { name: "directory", template: "folders" } },
    { name: ["-l", "--load-average"], description: "Don't start multiple jobs unless load is below N", args: { name: "N", isOptional: true } },
    { name: ["-o", "--old-file", "--assume-old"], description: "Consider FILE to be very old and don't remake it", args: { name: "file", template: "filepaths" } },
    { name: ["-W", "--what-if", "--new-file", "--assume-new"], description: "Consider FILE to be infinitely new", args: { name: "file", template: "filepaths" } },
    { name: "--warn-undefined-variables", description: "Warn when an undefined variable is referenced" },
  ],
};
export { spec as default };
