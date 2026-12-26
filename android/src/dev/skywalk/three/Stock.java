package dev.skywalk.three;

/** What of a film is already on the phone while it comes from the net. */
interface Stock {
    /** 0 .. 1: how much of what must be there before it may begin; 1 = it can be shown without stopping */
    float share();
    /** the picture would soon stand still */
    boolean low();
    /** about how many seconds until it may begin; -1 = not known */
    float secs();
    /** the film goes on at this second */
    void go(float s);
}
