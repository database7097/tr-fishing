package com.seung.trback.member.dto;

public record TokenResponse(String grantType, String accessToken, long expiresIn) {

    public static TokenResponse bearer(String accessToken, long expiresIn) {
        return new TokenResponse("Bearer", accessToken, expiresIn);
    }
}
