package app.kestack.capacitor.downloads;

final class Refusal extends Exception {

    private static final long serialVersionUID = 1L;

    final String code;

    Refusal(String code, String message) {
        super(message);
        this.code = code;
    }

    static Refusal missing(String id) {
        return new Refusal("NotFound", "There is no download \"" + id + "\".");
    }
}
