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
        } else {
            source = decodeParameter(source);
        }
        String encoded = Base64.getEncoder().encodeToString(source.getBytes(StandardCharsets.UTF_8));
        String title = decodeParameter(parameters.get("title"));
        // These values go into HTML attributes.  Whitelist them both for
        // robust rendering of manually edited macros and to keep the markup
        // safe before the React client reads it.
        String alignment = enumValue(parameters.get("alignment"), "center", "left", "center", "right", "top", "bottom");
        String order = enumValue(parameters.get("order"), "auto", "auto", "down", "up");
        String encodedTitle = Base64.getEncoder().encodeToString(title.getBytes(StandardCharsets.UTF_8));
        return "<div class=\"mad-editor-macro\" data-mad-editor-source=\"" + encoded
            + "\" data-mad-editor-title=\"" + encodedTitle
            + "\" data-mad-editor-alignment=\"" + alignment
            + "\" data-mad-editor-order=\"" + order + "\"></div>";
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

    /** Reads a Macro Browser string parameter while accepting old plain values. */
    private static String decodeParameter(String value) {
        if (value == null) return "";
        return value.startsWith(JSON_SOURCE_PREFIX)
            ? decodeJsonString(value.substring(JSON_SOURCE_PREFIX.length()))
            : value;
    }

    private static String enumValue(String value, String fallback, String... allowed) {
        if (value != null) {
            for (String candidate : allowed) {
                if (candidate.equals(value)) return value;
            }
        }
        return fallback;
    }
}
