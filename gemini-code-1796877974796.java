package com.no12.equalizer;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(No12AudioPlugin.class);
        super.onCreate(savedInstanceState);
    }
}