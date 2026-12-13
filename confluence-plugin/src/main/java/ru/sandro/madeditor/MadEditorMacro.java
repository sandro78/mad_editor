package ru.sandro.madeditor;

import com.atlassian.confluence.content.render.xhtml.ConversionContext;
import com.atlassian.confluence.macro.Macro;
import com.atlassian.confluence.macro.MacroExecutionException;

import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.Map;

/** Stores Mermaid text in the macro body and lets the React view render it. */
public class MadEditorMacro implements Macro {
    private static final String JSON_SOURCE_PREFIX = "json:";

    @Override
    public String execute(Map<String, String> parameters, String body, ConversionContext context) throws MacroExecutionException {
        // Custom Macro Browser dialogs in Confluence 8 reliably persist macro
        // parameters, whereas a plain-text body is not always passed through
        // macroBrowserComplete. Read the old body as a fallback so diagrams
        // created by earlier plugin versions remain available.
        String source = parameters.get("source");
        if (source == null) {
            source = body == null ? "" : body;
        } else if (source.startsWith(JSON_SOURCE_PREFIX)) {
            source = decodeJsonString(source.substring(JSON_SOURCE_PREFIX.length()));
        }
        String encoded = Base64.getEncoder().encodeToString(source.getBytes(StandardCharsets.UTF_8));
        return "<div class=\"mad-editor-macro\" data-mad-editor-source=\"" + encoded + "\"></div>";
    }

    @Override public BodyType getBodyType() { return BodyType.PLAIN_TEXT; }
    @Override public OutputType getOutputType() { return OutputType.BLOCK; }

    /** Decodes the JSON string created by JSON.stringify in the macro browser. */
    private static String decodeJsonString(String json) {
        if (json.length() < 2 || json.charAt(0) != '"' || json.charAt(json.length() - 1) != '"') return "";
        StringBuilder result = new StringBuilder(json.length() - 2);
        for (int index = 1; index < json.length() - 1; index++) {
            char current = json.charAt(index);
            if (current != '\\') {
                result.append(current);
                continue;
            }
            if (++index >= json.length() - 1) return "";
            char escape = json.charAt(index);
            switch (escape) {
                case '"': result.append('"'); break;
                case '\\': result.append('\\'); break;
                case '/': result.append('/'); break;
                case 'b': result.append('\b'); break;
                case 'f': result.append('\f'); break;
                case 'n': result.append('\n'); break;
                case 'r': result.append('\r'); break;
                case 't': result.append('\t'); break;
                case 'u':
                    if (index + 4 >= json.length() - 1) return "";
                    try {
                        result.append((char) Integer.parseInt(json.substring(index + 1, index + 5), 16));
                    } catch (NumberFormatException ignored) {
                        return "";
                    }
                    index += 4;
                    break;
                default: return "";
            }
        }
        return result.toString();
    }
}
