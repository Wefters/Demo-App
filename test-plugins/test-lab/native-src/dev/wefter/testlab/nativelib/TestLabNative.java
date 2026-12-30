package dev.wefter.testlab.nativelib;

/** The only class in test-lab-native.aar: proves a plugin's local .aar is linked into the app. */
public final class TestLabNative {
    private TestLabNative() {}

    /** A fixed greeting the Test Lab page checks for. */
    public static String greeting() {
        return "Hello from test-lab-native.aar";
    }
}
