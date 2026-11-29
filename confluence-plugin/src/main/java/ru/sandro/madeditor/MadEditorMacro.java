package ru.sandro.madeditor;

import com.atlassian.confluence.content.render.xhtml.ConversionContext;
import com.atlassian.confluence.macro.Macro;
import com.atlassian.confluence.macro.MacroExecutionException;

import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.Map;

/** Stores Mermaid text in the macro body and lets the React view render it. */
public class MadEditorMacro implements Macro {
    @Override
    public String execute(Map<String, String> parameters, String body, ConversionContext context) throws MacroExecutionException {
        String source = body == null ? "" : body;
        String encoded = Base64.getEncoder().encodeToString(source.getBytes(StandardCharsets.UTF_8));
        return "<div class=\"mad-editor-macro\" data-mad-editor-source=\"" + encoded + "\"></div>";
    }

    @Override public BodyType getBodyType() { return BodyType.PLAIN_TEXT; }
    @Override public OutputType getOutputType() { return OutputType.BLOCK; }
}
